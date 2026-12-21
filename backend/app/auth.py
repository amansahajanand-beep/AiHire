from datetime import datetime, timedelta
import hashlib
import secrets

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.config import get_settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
settings = get_settings()
ALGORITHM = "HS256"


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def token_expiry(now: datetime | None = None) -> datetime:
    """When a token issued now stops working (whole seconds, because that is the precision a JWT `exp` has)."""
    return (now or datetime.utcnow()).replace(microsecond=0) + timedelta(minutes=settings.access_token_expire_minutes)


def create_access_token(subject: str, sid: str | None = None, expire: datetime | None = None) -> str:
    """`sid` (optional) ties the token to a row in user_sessions, so Admin Panel login tracking can follow it. Tokens without one
    (issued before tracking existed, or by code that does not track) work exactly as they always did."""
    claims = {"sub": subject, "exp": expire or token_expiry()}
    if sid:
        claims["sid"] = sid
    return jwt.encode(claims, settings.secret_key, algorithm=ALGORITHM)


def decode_access_payload(token: str) -> tuple[str, str | None] | None:
    """(user id, session id or None) for a valid login token, else None."""
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[ALGORITHM])
        if payload.get("purpose"):  # reset tokens must not work as login tokens
            return None
        sub = payload.get("sub")
        if not sub:
            return None
        sid = payload.get("sid")
        return str(sub), (str(sid) if sid else None)
    except JWTError:
        return None


def decode_access_token(token: str) -> str | None:
    decoded = decode_access_payload(token)
    return decoded[0] if decoded else None


def _password_fingerprint(hashed_password: str) -> str:
    return hashlib.sha256(hashed_password.encode()).hexdigest()[:16]


def create_password_reset_token(user_id: str, hashed_password: str) -> str:
    """Single-use by design: the token embeds a fingerprint of the current password hash,
    so it stops working the moment the password changes."""
    expire = datetime.utcnow() + timedelta(minutes=settings.password_reset_expire_minutes)
    claims = {"sub": user_id, "purpose": "pwd_reset", "pf": _password_fingerprint(hashed_password), "exp": expire}
    return jwt.encode(claims, settings.secret_key, algorithm=ALGORITHM)


def decode_password_reset_token(token: str) -> tuple[str, str] | None:
    """Returns (user_id, password_fingerprint) for a valid reset token, else None."""
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[ALGORITHM])
    except JWTError:
        return None
    if payload.get("purpose") != "pwd_reset" or not payload.get("sub") or not payload.get("pf"):
        return None
    return str(payload["sub"]), str(payload["pf"])


def password_fingerprint_matches(hashed_password: str, fingerprint: str) -> bool:
    return secrets.compare_digest(_password_fingerprint(hashed_password), fingerprint)


def generate_client_id() -> str:
    return f"CLI-{secrets.token_hex(4).upper()}"


def generate_job_code() -> str:
    return f"JOB-{secrets.token_hex(3).upper()}"


def new_email_verification_token() -> tuple[str, str]:
    """(token for the email link, SHA-256 hash to store). The token itself is never saved."""
    token = secrets.token_urlsafe(32)
    return token, hash_email_verification_token(token)


def hash_email_verification_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
