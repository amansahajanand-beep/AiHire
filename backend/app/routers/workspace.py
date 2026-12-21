"""Workspace members and invitations. An owner (any account that signed up itself) can invite people by email; an invited person
accepts through the emailed link, creates their account, and then works on the owner's jobs and candidates under the owner's plan.
The number of people is capped by the plan's "Users" limit (pricing page)."""

from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.auth import (
    generate_client_id,
    hash_email_verification_token,
    hash_password,
    new_email_verification_token,
    verify_password,
)
from app.config import get_settings
from app.database import get_db
from app.deps import get_current_user
from app.emailer import send_invite_email
from app.models import User, WorkspaceInvite
from app.plan_limits import max_users
from app.schemas import AuthResponse, InviteAcceptRequest, InviteCreateRequest, InvitePreview
from app.routers.auth import user_out
from app.session_tracking import issue_login_token

router = APIRouter(prefix="/api/workspace", tags=["Workspace"])


def _workspace(user: User) -> User:
    """The owner account of the workspace this user belongs to (the user itself for an owner)."""
    return user.workspace_plan_owner


def _require_admin(user: User) -> None:
    if (user.role or "Admin") != "Admin":
        raise HTTPException(status_code=403, detail="Only workspace admins can manage users.")


def _live_invites(db: Session, owner_id: str) -> list[WorkspaceInvite]:
    now = datetime.utcnow()
    return (
        db.query(WorkspaceInvite)
        .filter(WorkspaceInvite.owner_id == owner_id, WorkspaceInvite.status == "pending", WorkspaceInvite.expires_at > now)
        .order_by(WorkspaceInvite.created_at.desc())
        .all()
    )


def _members(db: Session, owner: User) -> list[User]:
    return db.query(User).filter(User.owner_id == owner.id).order_by(User.created_at).all()


def _invite_out(i: WorkspaceInvite) -> dict:
    return {"id": i.id, "email": i.email, "role": i.role, "expires_at": i.expires_at, "created_at": i.created_at}


def _check_can_join(db: Session, existing: User, owner: User) -> None:
    """An account that already exists can be invited, as long as joining this workspace can't strand anyone's data."""
    if existing.id == owner.id:
        raise HTTPException(status_code=400, detail="That is your own email address.")
    if existing.owner_id == owner.id:
        raise HTTPException(status_code=400, detail="That person is already in your workspace.")
    if existing.owner_id:
        raise HTTPException(status_code=400, detail="That person already belongs to another workspace.")
    if db.query(User).filter(User.owner_id == existing.id).count():
        raise HTTPException(status_code=400, detail="That person already runs their own team workspace, so they can't join another one.")


@router.get("/members")
def list_members(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    owner = _workspace(current_user)
    members = _members(db, owner)
    invites = _live_invites(db, owner.id)
    return {
        "workspace": owner.company or owner.name,
        "can_manage": (current_user.role or "Admin") == "Admin",
        "seats_max": max_users(owner.plan),
        "seats_used": 1 + len(members) + len(invites),
        "members": [
            {"id": owner.id, "name": owner.name, "email": owner.email, "role": "Admin", "is_owner": True},
            *[{"id": m.id, "name": m.name, "email": m.email, "role": m.role or "Member", "is_owner": False} for m in members],
        ],
        "invites": [_invite_out(i) for i in invites],
    }


@router.post("/invites", status_code=status.HTTP_201_CREATED)
def create_invite(payload: InviteCreateRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_admin(current_user)
    owner = _workspace(current_user)
    email = payload.email.lower()

    existing = db.query(User).filter(User.email == email).first()
    if existing is not None:
        _check_can_join(db, existing, owner)

    # Inviting the same address again replaces the earlier link (a resend); it does not use a second seat.
    previous = [i for i in _live_invites(db, owner.id) if i.email == email]
    members = _members(db, owner)
    other_pending = len(_live_invites(db, owner.id)) - len(previous)
    limit = max_users(owner.plan)
    if 1 + len(members) + other_pending >= limit:
        raise HTTPException(
            status_code=403,
            detail=f"Your {(owner.plan or 'Free').strip().title()} plan allows {limit} user{'s' if limit != 1 else ''}. "
            "Remove a member or cancel an invitation, or upgrade your plan to invite more people.",
        )
    for old in previous:
        old.status = "revoked"

    cfg = get_settings()
    token, token_hash = new_email_verification_token()
    invite = WorkspaceInvite(
        owner_id=owner.id,
        email=email,
        role=payload.role,
        token_hash=token_hash,
        expires_at=datetime.utcnow() + timedelta(days=cfg.workspace_invite_expire_days),
    )
    db.add(invite)
    db.commit()
    db.refresh(invite)

    url = f"{cfg.frontend_url.rstrip('/')}/accept-invite?token={token}"
    sent = send_invite_email(email, current_user.name, owner.company or owner.name, payload.role, url, cfg.workspace_invite_expire_days, existing is not None)
    # The link goes back to the admin who is inviting (never listed later; only its hash is stored), so they can share it
    # themselves when the email is slow, filtered as spam, or could not be sent.
    out = {"invite": _invite_out(invite), "email_sent": sent, "accept_url": url}
    out["message"] = (
        f"Invitation sent to {email}. It may take a minute, and can land in Spam."
        if sent
        else "The invitation was created, but the email could not be sent. Share the link yourself."
    )
    return out


@router.delete("/invites/{invite_id}")
def revoke_invite(invite_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_admin(current_user)
    owner = _workspace(current_user)
    invite = db.query(WorkspaceInvite).filter(WorkspaceInvite.id == invite_id, WorkspaceInvite.owner_id == owner.id).first()
    if invite is None or invite.status != "pending":
        raise HTTPException(status_code=404, detail="Invitation not found.")
    invite.status = "revoked"
    db.commit()
    return {"message": "Invitation cancelled."}


@router.delete("/members/{member_id}")
def remove_member(member_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_admin(current_user)
    owner = _workspace(current_user)
    if member_id == owner.id:
        raise HTTPException(status_code=400, detail="The workspace owner can't be removed.")
    member = db.query(User).filter(User.id == member_id, User.owner_id == owner.id).first()
    if member is None:
        raise HTTPException(status_code=404, detail="Member not found.")
    # The person keeps their own account and anything they had before joining; they just stop working in this workspace.
    member.owner_id = None
    member.role = "Admin"
    db.commit()
    return {"message": "Member removed."}


def _invite_for_token(db: Session, token: str) -> WorkspaceInvite:
    invite = db.query(WorkspaceInvite).filter(WorkspaceInvite.token_hash == hash_email_verification_token(token)).first()
    if invite is None:
        raise HTTPException(status_code=400, detail="This invitation link is invalid.")
    if invite.status == "accepted":
        raise HTTPException(status_code=400, detail="This invitation has already been used. You can log in.")
    if invite.status == "revoked":
        raise HTTPException(status_code=400, detail="This invitation was cancelled. Ask for a new one.")
    if invite.expires_at < datetime.utcnow():
        raise HTTPException(status_code=400, detail="This invitation has expired. Ask for a new one.")
    return invite


@router.get("/invites/preview", response_model=InvitePreview)
def preview_invite(token: str, db: Session = Depends(get_db)):
    invite = _invite_for_token(db, token)
    owner = db.get(User, invite.owner_id)
    return InvitePreview(
        email=invite.email,
        role=invite.role,
        workspace=owner.company or owner.name,
        invited_by=owner.name,
        existing_account=db.query(User).filter(User.email == invite.email).first() is not None,
    )


@router.post("/invites/accept", response_model=AuthResponse)
def accept_invite(payload: InviteAcceptRequest, request: Request, db: Session = Depends(get_db)):
    invite = _invite_for_token(db, payload.token)
    owner = db.get(User, invite.owner_id)
    existing = db.query(User).filter(User.email == invite.email).first()

    if existing is not None:
        # Someone who already has an account proves it is them with their own password (the link alone proves the mailbox).
        if not verify_password(payload.password, existing.hashed_password):
            raise HTTPException(status_code=401, detail="Incorrect password for that HireScop account.")
        _check_can_join(db, existing, owner)
    elif not payload.name.strip():
        raise HTTPException(status_code=400, detail="Please enter your full name.")

    # Re-check the seat limit: the plan may have changed since the invitation was sent.
    if 1 + len(_members(db, owner)) >= max_users(owner.plan):
        raise HTTPException(status_code=403, detail="This workspace has no free user seat left. Ask the owner to free one.")

    # Atomic claim so one link can't be used twice at the same time.
    claimed = (
        db.query(WorkspaceInvite)
        .filter(WorkspaceInvite.id == invite.id, WorkspaceInvite.status == "pending")
        .update({"status": "accepted"}, synchronize_session=False)
    )
    if not claimed:
        db.rollback()
        raise HTTPException(status_code=400, detail="This invitation has already been used. You can log in.")

    if existing is not None:
        # Their own jobs and candidates stay in their account; they are hidden while they work in this workspace and come back
        # if they are removed from it.
        user = existing
        user.owner_id = owner.id
        user.role = invite.role
        user.email_verified = True
    else:
        client_id = generate_client_id()
        while db.query(User).filter(User.client_id == client_id).first():
            client_id = generate_client_id()
        user = User(
            client_id=client_id,
            name=payload.name.strip(),
            email=invite.email,
            hashed_password=hash_password(payload.password),
            company=owner.company,
            email_verified=True,  # they received the link at this address, which verifies it
            tour_completed=False,
            owner_id=owner.id,
            role=invite.role,
        )
        db.add(user)
        db.flush()
    invite.accepted_user_id = user.id
    db.commit()
    db.refresh(user)
    return AuthResponse(access_token=issue_login_token(db, user, request), user=user_out(user))
