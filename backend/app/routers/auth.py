import logging
from datetime import datetime, timedelta
from urllib.parse import urlparse

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app import plans
from app.auth import (
    create_password_reset_token,
    decode_access_payload,
    decode_password_reset_token,
    generate_client_id,
    hash_email_verification_token,
    hash_password,
    new_email_verification_token,
    password_fingerprint_matches,
    verify_password,
)
from app.config import get_settings
from app.database import get_db
from app.deps import bearer, get_current_user
from app.session_tracking import end_manually, issue_login_token
from app.emailer import send_password_reset_email, send_verification_email
from app.models import User
from app.schemas import (
    AuthResponse,
    AvatarUpdateRequest,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    RegisterResponse,
    ResendVerificationRequest,
    ResetPasswordRequest,
    UserOut,
    VerifyEmailRequest,
)

router = APIRouter(prefix="/api/auth", tags=["Auth"])

_SUPPORTED_PHONE_COUNTRY_CODES = {
    "1", "7", "20", "27", "30", "31", "32", "33", "34", "39", "41", "43", "44",
    "45", "46", "47", "48", "49", "51", "52", "54", "55", "56", "57", "60", "61",
    "62", "63", "64", "65", "66", "81", "82", "84", "86", "90", "91", "92", "94",
    "95", "98", "212", "213", "216", "233", "234", "251", "254", "255", "256",
    "263", "351", "353", "358", "380", "852", "880", "886", "965", "966", "968",
    "971", "972", "974", "977",
}


def _valid_profile_phone(raw: str) -> bool:
    # Keep accepting legacy Indian numbers stored before country codes were selectable.
    if raw.isascii() and raw.isdigit() and len(raw) == 10:
        return True
    if not raw.startswith("+"):
        return False
    digits = raw[1:]
    if not digits.isascii() or not digits.isdigit() or not 11 <= len(digits) <= 13:
        return False
    for calling_code in sorted(_SUPPORTED_PHONE_COUNTRY_CODES, key=len, reverse=True):
        if digits.startswith(calling_code):
            return len(digits) - len(calling_code) == 10
    return False


def user_out(user: User) -> UserOut:
    """The user as the API returns it. A workspace member sees the plan of the workspace they work in (the owner's)."""
    out = UserOut.model_validate(user)
    owner = user.workspace_plan_owner
    out.plan, out.plan_status = owner.plan, owner.plan_status
    out.role = user.role or "Admin"
    out.is_workspace_member = bool(user.owner_id)
    return out


logger = logging.getLogger("hireai.auth")
_LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1", "0.0.0.0"}
# Public tunnel hosts used to try the site from a phone or another computer. Accepted only when APP_ENV is not production.
_DEV_TUNNEL_SUFFIXES = (".trycloudflare.com", ".ngrok-free.dev", ".ngrok-free.app", ".ngrok.io")


def _link_base(request: Request) -> str:
    """Address the emailed link should open. Normally FRONTEND_URL, but when the person signed up from another address of the
    site (a phone on the network, a tunnel), the link has to open there too: "localhost" on their device is not this computer.
    The browser's Origin header is used only if it is FRONTEND_URL, one of CORS_ORIGINS, or (outside production) a dev tunnel,
    so a forged Origin can never point the link at an arbitrary site."""
    cfg = get_settings()
    base = cfg.frontend_url.rstrip("/")
    origin = (request.headers.get("origin") or "").strip().rstrip("/")
    parsed = urlparse(origin)
    if not origin or parsed.scheme not in ("http", "https") or not parsed.hostname or parsed.path or parsed.query or parsed.fragment:
        return base
    if origin == base or origin in {o.rstrip("/") for o in cfg.cors_origin_list}:
        return origin
    if cfg.app_env.lower() != "production" and parsed.scheme == "https" and parsed.hostname.endswith(_DEV_TUNNEL_SUFFIXES):
        return origin
    return base


def _issue_verification_email(db: Session, user: User, base: str | None = None) -> bool:
    """Stores a fresh single-use token (hash and expiry only) and emails the link. Any earlier link stops working.
    Returns True when the SMTP server accepted the email."""
    cfg = get_settings()
    base = (base or cfg.frontend_url).rstrip("/")
    # On a live server whose link address is still localhost, every emailed link would open on the reader's own computer and
    # fail, so refuse to send it and say so (the sign-up screen then reports "not sent" honestly).
    if cfg.app_env.lower() == "production" and (urlparse(base).hostname or "") in _LOCAL_HOSTS:
        logger.error("The verification link address is %r while APP_ENV=production: it would point at localhost, so the email was NOT sent. Set FRONTEND_URL to the public site address.", base)
        return False
    token, token_hash = new_email_verification_token()
    now = datetime.utcnow()
    user.email_verification_token_hash = token_hash
    user.email_verification_expires_at = now + timedelta(hours=cfg.email_verification_expire_hours)
    user.email_verification_sent_at = now
    db.commit()
    url = f"{base}/verify-email?token={token}"
    return send_verification_email(user.email, user.name, url)


@router.post("/register", response_model=RegisterResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    phone = (payload.phone or "").strip()
    if phone and not _valid_profile_phone(phone):
        raise HTTPException(status_code=400, detail="Enter a valid 10-digit phone number with its country code")

    # Ensure unique client_id
    client_id = generate_client_id()
    while db.query(User).filter(User.client_id == client_id).first():
        client_id = generate_client_id()

    user = User(
        client_id=client_id,
        name=payload.name.strip(),
        email=payload.email.lower(),
        hashed_password=hash_password(payload.password),
        company=(payload.company or "").strip() or None,
        city=(payload.city or "").strip() or None,
        country=(payload.country or "").strip() or None,
        phone=phone or None,
        email_verified=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # No access token: the account stays locked until the emailed link is opened.
    sent = _issue_verification_email(db, user, _link_base(request))
    return RegisterResponse(
        message="Account created. We sent a verification link to your email." if sent else "Account created, but the verification email could not be sent. Use Resend to try again.",
        email=user.email,
        email_sent=sent,
    )


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    # Checked only after the password is right, so this message can't be used to find out which emails are registered.
    if not user.email_verified:
        raise HTTPException(status_code=403, detail="Please verify your email address before logging in.")

    token = issue_login_token(db, user, request)  # the token plus its one login-tracking row
    return AuthResponse(access_token=token, user=user_out(user))


@router.post("/logout")
def logout(
    credentials=Depends(bearer),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Records a deliberate sign-out for Admin Panel login tracking. It does NOT invalidate the token (tokens are stateless and stay
    valid until they expire, exactly as before); the browser discards it. Safe to call twice, and a token from before tracking
    existed simply has nothing to record."""
    decoded = decode_access_payload(credentials.credentials) if credentials else None
    recorded = bool(decoded and decoded[1] and end_manually(db, decoded[1], current_user.id))
    return {"message": "Signed out", "recorded": recorded}


@router.post("/verify-email")
def verify_email(payload: VerifyEmailRequest, db: Session = Depends(get_db)):
    """Validates the emailed token. Single use: the first valid click verifies the account and burns the token, so opening the
    same link again is rejected as already used. An unknown token is invalid; an expired one is rejected."""
    user = db.query(User).filter(User.email_verification_token_hash == hash_email_verification_token(payload.token)).first()
    if user is None:
        raise HTTPException(status_code=400, detail="This verification link is invalid.")
    if user.email_verified:
        raise HTTPException(status_code=400, detail="This verification link has already been used. You can log in.")
    if user.email_verification_expires_at is None or user.email_verification_expires_at < datetime.utcnow():
        raise HTTPException(status_code=400, detail="This verification link has expired. Request a new one.")
    # Atomic claim: only one concurrent request can flip email_verified from False, so a replayed link can't verify twice.
    claimed = (
        db.query(User)
        .filter(User.id == user.id, User.email_verified.is_(False), User.email_verification_token_hash == user.email_verification_token_hash)
        .update({"email_verified": True, "email_verification_expires_at": datetime.utcnow()}, synchronize_session=False)
    )
    db.commit()
    if not claimed:
        raise HTTPException(status_code=400, detail="This verification link has already been used. You can log in.")
    return {"message": "Email verified successfully. You can now log in."}


@router.post("/resend-verification")
def resend_verification(payload: ResendVerificationRequest, request: Request, db: Session = Depends(get_db)):
    """Always answers the same way so it can't be used to discover which emails are registered. An unverified account gets a
    new link (the previous one stops working); a repeat inside the cooldown is ignored."""
    if not get_settings().smtp_host:
        # Server-wide (the same for every address), so saying it reveals nothing about which emails are registered.
        raise HTTPException(status_code=503, detail="Email delivery is not configured on this server, so a verification email cannot be sent right now.")
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if user and not user.email_verified:
        gap = get_settings().email_verification_resend_seconds
        sent_at = user.email_verification_sent_at
        if sent_at is None or (datetime.utcnow() - sent_at).total_seconds() >= gap:
            if not _issue_verification_email(db, user, _link_base(request)):
                # Never say "sent" when the mail server did not accept it. (This is only visible for a real unverified account.)
                raise HTTPException(status_code=503, detail="We couldn't send the verification email right now. Please try again in a few minutes.")
    return {"message": "If that email belongs to an unverified account, a new verification link has been sent."}


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return user_out(current_user)


@router.get("/plan")
def my_plan(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """The user's plan, its limits and current usage (drives the upload screen)."""
    return plans.usage_summary(db, current_user)


@router.post("/tour-complete", response_model=UserOut)
def complete_tour(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Records that the user finished or skipped the first-login tour, so it is never shown again."""
    if not current_user.tour_completed:
        current_user.tour_completed = True
        db.commit()
        db.refresh(current_user)
    return user_out(current_user)


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, background: BackgroundTasks, db: Session = Depends(get_db)):
    """Always answers the same way so it can't be used to discover which emails are registered."""
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if user:
        token = create_password_reset_token(user.id, user.hashed_password)
        url = f"{get_settings().frontend_url.rstrip('/')}/reset-password?token={token}"
        background.add_task(send_password_reset_email, user.email, user.name, url)
    return {"message": "If that email is registered, a reset link has been sent."}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    decoded = decode_password_reset_token(payload.token)
    user = db.get(User, decoded[0]) if decoded else None
    if not user or not password_fingerprint_matches(user.hashed_password, decoded[1]):
        raise HTTPException(status_code=400, detail="This reset link is invalid or has expired")
    user.hashed_password = hash_password(payload.password)
    db.commit()
    return {"message": "Password updated. You can now sign in."}


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    if payload.current_password == payload.password:
        raise HTTPException(status_code=400, detail="New password must be different from the current one")
    current_user.hashed_password = hash_password(payload.password)
    db.commit()
    return {"message": "Password updated"}


@router.patch("/me", response_model=UserOut)
def update_profile(
    payload: ProfileUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Updates name, phone and company. Email is intentionally not editable."""
    fields = payload.model_fields_set
    if "name" in fields and payload.name is not None:
        current_user.name = payload.name.strip()
    if "phone" in fields:
        raw = (payload.phone or "").strip()
        if raw:
            if not _valid_profile_phone(raw):
                raise HTTPException(status_code=422, detail="Phone number must be exactly 10 digits with a supported country code")
            current_user.phone = raw
        else:
            current_user.phone = None
    if "company" in fields:
        current_user.company = (payload.company or "").strip() or None
    db.commit()
    db.refresh(current_user)
    return user_out(current_user)


_AVATAR_PREFIXES = ("data:image/jpeg;base64,", "data:image/png;base64,", "data:image/webp;base64,")


@router.put("/avatar", response_model=UserOut)
def set_avatar(
    payload: AvatarUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not payload.image.startswith(_AVATAR_PREFIXES):
        raise HTTPException(status_code=422, detail="Profile picture must be a JPEG, PNG or WebP image")
    current_user.avatar = payload.image
    db.commit()
    db.refresh(current_user)
    return user_out(current_user)


@router.delete("/avatar", response_model=UserOut)
def remove_avatar(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    current_user.avatar = None
    db.commit()
    db.refresh(current_user)
    return user_out(current_user)
