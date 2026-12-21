from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.auth import decode_access_payload
from app.session_tracking import touch
from app.config import get_settings
from app.database import get_db
from app.models import User

bearer = HTTPBearer(auto_error=False)
settings = get_settings()


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

    decoded = decode_access_payload(credentials.credentials)
    if not decoded:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    user_id, sid = decoded

    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    if sid:  # login tracking: a token from before tracking existed has no sid and is used exactly as before
        touch(db, sid, user.id)
    return user


def require_super_admin(user: User = Depends(get_current_user)) -> User:
    """Admin Panel guard. Reads the flag from the database row on every request (never from the token or anything the client
    sends), so switching an account off takes effect at once. Missing or bad login is 401 (from get_current_user); a signed-in
    account that is not a super admin gets 403."""
    if not user.is_super_admin or not user.email_verified:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required")
    return user
