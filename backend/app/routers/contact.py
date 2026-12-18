"""Public Contact-form endpoint: validates, rate-limits, and emails the message to the configured business inbox."""

import logging
import threading
import time

from fastapi import APIRouter, HTTPException, Request

from app.config import get_settings
from app.emailer import send_contact_email
from app.schemas import ContactRequest

router = APIRouter(prefix="/api/contact", tags=["contact"])
logger = logging.getLogger("hireai.contact")

# Spam protection: at most MAX_PER_WINDOW messages per client address per WINDOW_SECONDS (in memory, per process).
WINDOW_SECONDS = 600
MAX_PER_WINDOW = 5
_hits: dict[str, list[float]] = {}
_lock = threading.Lock()


def _client_key(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for", "")
    return (fwd.split(",")[0].strip() if fwd else "") or (request.client.host if request.client else "unknown")


def _rate_limited(key: str) -> bool:
    now = time.monotonic()
    with _lock:
        recent = [t for t in _hits.get(key, []) if now - t < WINDOW_SECONDS]
        if len(recent) >= MAX_PER_WINDOW:
            _hits[key] = recent
            return True
        recent.append(now)
        _hits[key] = recent
        if len(_hits) > 5000:  # keep memory bounded
            for k in [k for k, v in _hits.items() if not v or now - v[-1] >= WINDOW_SECONDS]:
                _hits.pop(k, None)
        return False


@router.post("")
def send_message(body: ContactRequest, request: Request):
    s = get_settings()
    if body.website:
        # Honeypot filled: a bot. Answer like a success so it learns nothing, but send nothing.
        logger.info("Contact form honeypot triggered; message dropped")
        return {"sent": True}
    if not s.contact_to_email or not s.smtp_host:
        raise HTTPException(503, "The contact form is not available right now. Please try again later.")
    if _rate_limited(_client_key(request)):
        raise HTTPException(429, "Too many messages. Please wait a few minutes and try again.")
    ok = send_contact_email(s.contact_to_email, body.name.strip(), str(body.email), body.subject.strip(), body.message.strip())
    if not ok:
        raise HTTPException(502, "We couldn't send your message right now. Please try again in a moment.")
    return {"sent": True}
