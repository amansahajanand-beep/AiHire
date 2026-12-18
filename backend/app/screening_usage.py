"""Monthly "Profile screenings" allowance: how many profiles an account has screened in its current monthly cycle.

* Limits come from the Pricing page's "Profile screenings per month" row (src/pages/pricing/content.js): Free 10,
  Starter 100, Growth 300. Enterprise lists "1,000+", a floor and not a cap, so it is not limited here.
* What counts: candidates whose AI screening finished (`completed`) in the cycle. Failed or cancelled ones never count.
  Resumes still being screened (`queued`/`processing`) are reserved against the allowance so concurrent uploads cannot
  exceed it; they free the slot again if they fail.
* The cycle follows billing: monthly windows of DAYS_PER_MONTH days from the start of the active paid invoice. Accounts
  with no active paid invoice (Free, or a plan set without an invoice) use the calendar month (UTC).
"""

from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app.models import Candidate, Invoice, User
from app.routers.billing import DAYS_PER_MONTH

_MAX_SCREENINGS = {"free": 10, "starter": 100, "growth": 300}  # enterprise: "1,000+" on the pricing page, no cap

# A resume that has been "processing" for longer than this is treated as stuck and stops reserving a slot.
PENDING_WINDOW = timedelta(hours=2)


def monthly_screening_limit(plan: str | None) -> int | None:
    """None = no cap (Enterprise). Unknown or legacy plan names get the Free allowance, like the upload limits."""
    key = (plan or "").strip().lower()
    if key == "enterprise":
        return None
    return _MAX_SCREENINGS.get(key, _MAX_SCREENINGS["free"])


def _calendar_month(now: datetime) -> tuple[datetime, datetime]:
    start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    end = (start.replace(year=start.year + 1, month=1) if start.month == 12 else start.replace(month=start.month + 1))
    return start, end


def cycle_window(db: Session, user: User, now: datetime | None = None) -> tuple[datetime, datetime]:
    """The [start, end) of the monthly cycle containing `now`."""
    now = now or datetime.utcnow()
    invoice = (
        db.query(Invoice)
        .filter(Invoice.user_id == user.workspace_owner_id, Invoice.status == "Paid", Invoice.months > 0, Invoice.period_start <= now, Invoice.period_end > now)  # add-on-only invoices (months 0) are not a plan cycle
        .order_by(Invoice.period_start.desc())
        .first()
    )
    if invoice is None:
        return _calendar_month(now)
    length = timedelta(days=DAYS_PER_MONTH)
    n = (now - invoice.period_start) // length
    start = invoice.period_start + n * length
    return start, min(start + length, invoice.period_end)


def usage_snapshot(db: Session, user: User, now: datetime | None = None) -> dict:
    now = now or datetime.utcnow()
    start, end = cycle_window(db, user, now)
    used = (
        db.query(Candidate)
        .filter(Candidate.user_id == user.workspace_owner_id, Candidate.screening_status == "completed",
                Candidate.screened_on >= start, Candidate.screened_on < end)
        .count()
    )
    pending = (
        db.query(Candidate)
        .filter(Candidate.user_id == user.workspace_owner_id, Candidate.screening_status.in_(("queued", "processing")),
                Candidate.created_at >= max(start, now - PENDING_WINDOW))
        .count()
    )
    limit = monthly_screening_limit(user.workspace_plan_owner.plan)
    return {
        "plan": (user.workspace_plan_owner.plan or "").strip() or "Free",
        "limit": limit,
        "used": used,
        "pending": pending,
        "remaining": None if limit is None else max(limit - used - pending, 0),
        "period_start": start,
        "period_end": end,
    }
