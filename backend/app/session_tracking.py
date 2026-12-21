"""Login/logout tracking for the Admin Panel (see models.UserSession for what is and is not known).

Nothing here changes who may sign in or what a token allows. A failure to record a session must never block a login or a request,
so every database write below is best-effort.
"""

import re
import time
import uuid
from datetime import datetime

from fastapi import Request
from sqlalchemy import update
from sqlalchemy.orm import Session

from app.auth import create_access_token, token_expiry
from app.models import User, UserSession

TOUCH_EVERY_SECONDS = 300  # last_seen_at is refreshed at most this often per login
_last_touch: dict[str, float] = {}  # session id -> monotonic time of the last write, per process

_BROWSERS = (("Edg/", "Edge"), ("OPR/", "Opera"), ("Firefox/", "Firefox"), ("Chrome/", "Chrome"), ("CriOS/", "Chrome"), ("Safari/", "Safari"))
_SYSTEMS = (("Windows", "Windows"), ("Android", "Android"), ("iPhone", "iOS"), ("iPad", "iPadOS"), ("Mac OS X", "macOS"), ("CrOS", "ChromeOS"), ("Linux", "Linux"))


def parse_user_agent(user_agent: str | None) -> tuple[str | None, str | None]:
    """(browser, operating system) read from the User-Agent header; None for a part that cannot be detected. Never the raw header."""
    ua = (user_agent or "")[:400]
    browser = next((name for key, name in _BROWSERS if key in ua), None)
    system = next((name for key, name in _SYSTEMS if re.search(re.escape(key), ua)), None)
    return browser, system


def device_label(user_agent: str | None) -> str:
    """A short, human label such as "Chrome on Windows"."""
    browser, system = parse_user_agent(user_agent)
    if browser and system:
        return f"{browser} on {system}"
    return browser or system or "Unknown device"


def issue_login_token(db: Session, user: User, request: Request | None) -> str:
    """Creates the login token for `user` together with its one session row (one row per login, never per request)."""
    now = datetime.utcnow()
    expires = token_expiry(now)
    sid = str(uuid.uuid4())
    ua = request.headers.get("user-agent") if request else None
    browser, system = parse_user_agent(ua)
    try:
        db.add(UserSession(
            id=sid, user_id=user.id, created_at=now, last_seen_at=now, expires_at=expires,
            device=device_label(ua), browser=browser, os=system,
        ))
        db.commit()
    except Exception:  # tracking is a convenience; signing in must still work
        db.rollback()
        return create_access_token(user.id, expire=expires)
    return create_access_token(user.id, sid=sid, expire=expires)


def touch(db: Session, sid: str, user_id: str) -> None:
    """Refreshes last_seen_at for an open session, at most once per TOUCH_EVERY_SECONDS (cheap: usually no database work at all)."""
    mono = time.monotonic()
    if mono - _last_touch.get(sid, -TOUCH_EVERY_SECONDS) < TOUCH_EVERY_SECONDS:
        return
    _last_touch[sid] = mono
    if len(_last_touch) > 5000:  # keep the per-process memory bounded
        for key in sorted(_last_touch, key=_last_touch.get)[:2500]:
            _last_touch.pop(key, None)
    now = datetime.utcnow()
    try:
        db.execute(
            update(UserSession)
            .where(UserSession.id == sid, UserSession.user_id == user_id, UserSession.ended_at.is_(None), UserSession.expires_at > now)
            .values(last_seen_at=now)
        )
        db.commit()
    except Exception:
        db.rollback()


def end_manually(db: Session, sid: str, user_id: str) -> bool:
    """Records a deliberate sign-out with the server's clock. Only an open, unexpired session of this user can be ended, once."""
    now = datetime.utcnow()
    result = db.execute(
        update(UserSession)
        .where(UserSession.id == sid, UserSession.user_id == user_id, UserSession.ended_at.is_(None), UserSession.expires_at > now)
        .values(ended_at=now, end_reason="manual", last_seen_at=now)
    )
    db.commit()
    return bool(result.rowcount)
