"""Admin Panel API. Super Admin only. Read-only, except for one action: recording an Enterprise invoice.

Enterprise has no online checkout (it is quoted by sales), so after the customer has paid, a Super Admin records the agreed amount and
period here. That creates the invoice the customer sees and activates the Enterprise plan, as a successful checkout does.

Everything here is read from the real tables (users, invoices, jobs, candidates); nothing is invented or stored separately.
Every route sits behind `require_super_admin`, which is attached to the router, so no endpoint here can be reached without it.

How subscriptions are read (the app has no separate subscriptions table):
  * Plan and status are the plan owner's `users.plan` / `users.plan_status`. An invited workspace member has no plan of their own:
    they work under the owner's, so that is the one shown (and marked "Member").
  * Plan names other than Starter / Growth / Enterprise (e.g. the old "Pro") behave as Free everywhere in the app
    (`plans.get_plan`), so they are counted as Free here too, and the stored name is shown beside it.
  * Subscription start and end come from the owner's latest paid plan invoice (months > 0). Free accounts, and plans set without a
    purchase, have none.
  * Cancelled = stored plan_status "Cancelled". Expired = stored "Expired", or a paid plan whose latest plan invoice period has ended
    (the app itself never lowers plan_status when a period ends, so this is how an ended period becomes visible). Any other
    non-Active stored value is reported as "Inactive" under its own count, never folded into the two above. Nothing in the app writes
    "Cancelled" today, so that count is honestly 0.
  * Revenue is deliberately not reported: there is no payment gateway yet, so invoices are not proof of money received.
"""

import hashlib
import logging
import threading
from datetime import date, datetime, time, timedelta
from math import ceil

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field
from sqlalchemy import and_, case, func, literal, or_, select
from sqlalchemy.orm import Session, aliased

from app import plans
from app.database import get_db
from app.deps import require_super_admin
from app.models import Candidate, Invoice, User, UserSession
from app.routers.billing import ADDON_DAYS, DAYS_PER_MONTH, _active_addon_invoice, _next_number
from app.screening_usage import usage_snapshot


def _no_store(response: Response) -> None:
    # Account data must never be kept by a browser or proxy cache.
    response.headers["Cache-Control"] = "no-store"


router = APIRouter(prefix="/api/admin", tags=["Admin"], dependencies=[Depends(require_super_admin), Depends(_no_store)])

PAID_KEYS = ("starter", "growth", "enterprise")
PLAN_FILTERS = ("free", *PAID_KEYS)
PLAN_NAMES = {"free": "Free", "starter": "Starter", "growth": "Growth", "enterprise": "Enterprise"}


class _Q:
    """The SQL pieces every list and count shares, so the cards, the filters and the table can never disagree."""

    def __init__(self, now: datetime):
        self.owner = aliased(User)  # the plan owner of a workspace member; NULL for an account that owns its own workspace
        o = self.owner
        raw_plan = func.lower(func.trim(func.coalesce(o.plan, User.plan)))
        self.plan_key = case((raw_plan.in_(PAID_KEYS), raw_plan), else_="free")
        self.is_paid = self.plan_key != "free"
        status = func.lower(func.trim(func.coalesce(o.plan_status, User.plan_status)))
        plan_end = (
            select(func.max(Invoice.period_end))
            .where(Invoice.user_id == func.coalesce(o.id, User.id), Invoice.months > 0, func.lower(Invoice.status) == "paid")
            .correlate(User, o)
            .scalar_subquery()
        )
        self.cancelled = status.in_(("cancelled", "canceled"))
        ended = and_(self.is_paid, status == "active", plan_end.is_not(None), plan_end < now)
        self.expired = or_(status == "expired", ended)
        self.other = and_(status != "active", ~self.cancelled, status != "expired")  # some other non-Active value
        self.active_paid = and_(self.is_paid, status == "active", ~ended)

    def base(self, *cols):
        return select(*cols).select_from(User).outerjoin(self.owner, User.owner_id == self.owner.id)


# ── Login tracking (models.UserSession) ────────────────────────────────────────────────────────────
# "Today" everywhere in the Admin Panel is the SERVER's UTC calendar day (00:00 to 24:00 UTC), stated on the page.
# Stored outcome of a login, derived only from facts the server knows:
#   completed (shown "Logged out"): the person signed out; ended_at is the server time of that sign-out.
#   expired: no sign-out was recorded and the token's expiry has passed. Whether and when they signed out is UNKNOWN, so no logout
#            time or duration is invented; the page shows "Unknown" and, separately, when the login expired.
#   active: the token is still valid. Closing the browser or losing internet is not a sign-out, so such a session stays active until
#           the token expires.
# Presence (only for active sessions) is a separate, derived hint: "active_now" when the token was last seen within
# ACTIVE_NOW_MINUTES, otherwise "idle" (signed in, but nothing heard recently). A valid token alone never means "using the app".
# No session is ever reported with an unknown status: every row falls into exactly one of the three above.

ACTIVE_NOW_MINUTES = 15


def _session_state(s: UserSession, now: datetime) -> str:
    if s.ended_at is not None:
        return "completed"
    return "expired" if s.expires_at <= now else "active"


def _session_row(s: UserSession, now: datetime, user: User | None = None) -> dict:
    state = _session_state(s, now)
    if state == "completed":
        duration = max(0, int((s.ended_at - s.created_at).total_seconds()))
    elif state == "active":
        duration = max(0, int((now - s.created_at).total_seconds()))  # so far; the page labels it as live
    else:
        duration = None  # expired: when they stopped is unknown
    presence = None
    if state == "active":
        presence = "active_now" if s.last_seen_at >= now - timedelta(minutes=ACTIVE_NOW_MINUTES) else "idle"
    row = {
        # Not the session id itself (that is the claim inside the login token): a one-way reference is enough to key a table row.
        "ref": hashlib.sha256(s.id.encode()).hexdigest()[:12],
        "login_at": s.created_at,
        "last_seen_at": s.last_seen_at,
        "logout_at": s.ended_at if state == "completed" else None,
        "expired_at": s.expires_at if state == "expired" else None,
        "ended_by": "manual" if state == "completed" else ("expiry" if state == "expired" else None),
        "status": state,
        "presence": presence,
        "duration_seconds": duration,
        "duration_is_live": state == "active",
        "device": s.device or "Unknown device",
        "browser": s.browser or "Unknown",
        "os": s.os or "Unknown",
    }
    if user is not None:
        row.update({"user_id": user.id, "name": user.name, "email": user.email})
    return row


def _epoch_diff(dialect: str, later, earlier):
    """Seconds between two datetime values, on both SQLite and Postgres (for sorting by duration)."""
    if dialect == "sqlite":
        return (func.julianday(later) - func.julianday(earlier)) * 86400.0
    return func.extract("epoch", later - earlier)


def _tracking_started(db: Session) -> datetime | None:
    return db.execute(select(func.min(UserSession.created_at))).scalar()


def _escape_like(text: str) -> str:
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _filters(q: _Q, search: str, plan: str, status: str, account: str, account_type: str = "all") -> list:
    conds = []
    term = search.strip()[:100]
    if term:
        like = f"%{_escape_like(term)}%"
        conds.append(or_(*(col.ilike(like, escape="\\") for col in (User.name, User.email, User.company, User.client_id))))
    if plan == "paid":  # Starter, Growth and Enterprise together (the Subscriptions page)
        conds.append(q.is_paid)
    elif plan != "all":
        conds.append(q.plan_key == plan)
    if status == "active":
        conds.append(q.active_paid)
    elif status == "cancelled":
        conds.append(q.cancelled)
    elif status == "expired":
        conds.append(q.expired)
    elif status == "inactive":
        conds.append(q.other)
    if account_type == "member":  # invited workspace members only (owners excluded)
        conds.append(User.owner_id.is_not(None))
    elif account_type == "owner":
        conds.append(User.owner_id.is_(None))
    if account == "verified":
        conds.append(User.email_verified.is_(True))
    elif account == "unverified":
        conds.append(User.email_verified.is_(False))
    return conds


def _plan_periods(db: Session, owner_ids: set[str]) -> dict[str, Invoice]:
    """Each plan owner's latest paid plan invoice (the current or most recent subscription period)."""
    if not owner_ids:
        return {}
    rows = (
        db.query(Invoice)
        .filter(Invoice.user_id.in_(owner_ids), Invoice.months > 0, func.lower(Invoice.status) == "paid")
        .order_by(Invoice.period_start.desc(), Invoice.created_at.desc())
        .all()
    )
    latest: dict[str, Invoice] = {}
    for inv in rows:
        latest.setdefault(inv.user_id, inv)
    return latest


def _subscription(owner: User, period: Invoice | None, now: datetime) -> dict:
    stored = (owner.plan or "").strip()
    key = stored.lower() if stored.lower() in PAID_KEYS else "free"
    status = (owner.plan_status or "").strip()
    ended = bool(key != "free" and period is not None and period.period_end < now)
    lowered = status.lower()
    if lowered in ("cancelled", "canceled"):
        state = "cancelled"
    elif lowered == "expired" or (lowered == "active" and ended):
        state = "expired"
    elif lowered == "active":
        state = "active"
    else:
        state = "inactive"
    return {
        "plan": PLAN_NAMES[key],
        "plan_key": key,
        # The stored name when it is not one of the four (e.g. the old "Pro"): it behaves as Free.
        "stored_plan": stored if stored and stored.lower() not in PLAN_FILTERS else None,
        "plan_status": status or "Active",
        "subscription_state": state,
        "period_ended": ended,
        "subscription_start": period.period_start if period else None,
        "subscription_end": period.period_end if period else None,
    }


def _row(user: User, owner: User | None, period: Invoice | None, now: datetime) -> dict:
    plan_owner = owner or user
    return {
        "id": user.id,
        "client_id": user.client_id,
        "name": user.name,
        "email": user.email,
        "phone": user.phone,
        "company": user.company,
        "created_at": user.created_at,
        "account_type": "Member" if owner else "Owner",
        "workspace_owner_name": owner.name if owner else None,
        "email_verified": bool(user.email_verified),
        "account_status": "Verified" if user.email_verified else "Unverified",
        **_subscription(plan_owner, period, now),
    }


@router.get("/overview")
def overview(db: Session = Depends(get_db)):
    now = datetime.utcnow()
    q = _Q(now)

    def count(cond):
        return func.coalesce(func.sum(case((cond, 1), else_=0)), 0)

    row = db.execute(
        q.base(
            func.count(User.id),
            count(q.plan_key == "free"),
            count(q.plan_key == "starter"),
            count(q.plan_key == "growth"),
            count(q.plan_key == "enterprise"),
            count(q.active_paid),
            count(q.cancelled),
            count(q.expired),
            count(q.other),
            count(User.email_verified.is_(False)),
            count(User.owner_id.is_not(None)),
        )
    ).one()
    total, free, starter, growth, enterprise, active_paid, cancelled, expired, other, unverified, members = (int(v or 0) for v in row)

    # New sign-ups per day for the last 30 days (UTC), from users.created_at. Days with none are listed as 0.
    first_day = now.date() - timedelta(days=29)
    per_day = {
        str(day)[:10]: int(n)
        for day, n in db.execute(
            select(func.date(User.created_at), func.count(User.id)).where(User.created_at >= datetime.combine(first_day, datetime.min.time())).group_by(func.date(User.created_at))
        ).all()
    }
    today_start = datetime.combine(now.date(), time.min)
    open_session = and_(UserSession.ended_at.is_(None), UserSession.expires_at > now)
    active_users = db.execute(select(func.count(func.distinct(UserSession.user_id))).where(open_session)).scalar_one()
    threshold = now - timedelta(minutes=ACTIVE_NOW_MINUTES)
    active_now_users = db.execute(select(func.count(func.distinct(UserSession.user_id))).where(open_session, UserSession.last_seen_at >= threshold)).scalar_one()
    active_today = db.execute(
        select(func.count(func.distinct(UserSession.user_id))).where(or_(UserSession.created_at >= today_start, UserSession.last_seen_at >= today_start))
    ).scalar_one()
    never_logged_in = db.execute(select(func.count(User.id)).where(~select(UserSession.id).where(UserSession.user_id == User.id).exists())).scalar_one()
    signed_in = db.execute(
        select(UserSession, User).join(User, User.id == UserSession.user_id).where(open_session).order_by(UserSession.last_seen_at.desc(), UserSession.id).limit(10)
    ).all()
    logins_today, users_today = db.execute(
        select(func.count(UserSession.id), func.count(func.distinct(UserSession.user_id))).where(UserSession.created_at >= today_start)
    ).one()
    durations = [(e - c).total_seconds() for c, e in db.execute(select(UserSession.created_at, UserSession.ended_at).where(UserSession.ended_at.is_not(None))).all()]
    recent = db.execute(
        select(User.id, User.name, User.email, func.max(UserSession.last_seen_at).label("seen"))
        .join(UserSession, UserSession.user_id == User.id)
        .group_by(User.id, User.name, User.email)
        .order_by(func.max(UserSession.last_seen_at).desc())
        .limit(5)
    ).all()
    sessions = {
        "tracking_started_at": _tracking_started(db),
        "today_utc": now.date().isoformat(),
        "active_now_minutes": ACTIVE_NOW_MINUTES,
        "currently_active_users": int(active_users),  # users with at least one valid, not signed-out session (token not expired)
        "active_now_users": int(active_now_users),  # of those, heard from within ACTIVE_NOW_MINUTES
        "users_active_today": int(active_today),  # any session started, or last seen, on the UTC day
        # Registered users with no session row at all. Sessions are only recorded from `tracking_started_at`, so this includes everyone
        # who simply has not signed in since then, not only people who never signed in.
        "never_logged_in": int(never_logged_in),
        "signed_in_sessions": [_session_row(s_, now, u_) for s_, u_ in signed_in],
        "logins_today": int(logins_today),  # one session row per successful login, so this is also the number of sessions today
        "users_logged_in_today": int(users_today),
        "average_completed_duration_seconds": int(sum(durations) / len(durations)) if durations else None,
        "completed_sessions": len(durations),
        "recently_active": [{"user_id": i, "name": n, "email": e, "last_seen_at": seen} for i, n, e, seen in recent],
    }
    registrations = [{"date": (first_day + timedelta(days=i)).isoformat(), "count": per_day.get((first_day + timedelta(days=i)).isoformat(), 0)} for i in range(30)]
    return {
        "generated_at": now,
        "total_users": total,
        "by_plan": {"free": free, "starter": starter, "growth": growth, "enterprise": enterprise},
        # Paid plans (Starter, Growth, Enterprise) that are in force. Free is not a subscription, so it is not counted here.
        "active_subscriptions": active_paid,
        "cancelled": cancelled,
        "expired": expired,
        # Accounts with some other non-Active stored status (none today); shown only when above 0.
        "other_inactive": other,
        "registrations_last_30_days": registrations,
        "sessions": sessions,
        "unverified_accounts": unverified,
        "workspace_members": members,
    }


@router.get("/users")
def list_users(
    q: str = Query("", max_length=100),
    plan: str = Query("all", pattern="^(all|paid|free|starter|growth|enterprise)$"),
    status: str = Query("all", pattern="^(all|active|cancelled|expired|inactive)$"),
    account: str = Query("all", pattern="^(all|verified|unverified)$"),
    account_type: str = Query("all", pattern="^(all|owner|member)$"),
    sort: str = Query("created_at", pattern="^(created_at|name)$"),
    order: str = Query("desc", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    now = datetime.utcnow()
    sql = _Q(now)
    conds = _filters(sql, q, plan, status, account, account_type)

    total = db.execute(sql.base(func.count(User.id)).where(*conds)).scalar_one()
    sort_col = func.lower(User.name) if sort == "name" else User.created_at
    sort_col = sort_col.asc() if order == "asc" else sort_col.desc()
    rows = db.execute(
        select(User, sql.owner)
        .select_from(User)
        .outerjoin(sql.owner, User.owner_id == sql.owner.id)
        .where(*conds)
        .order_by(sort_col, User.id)  # id breaks ties, so a page never repeats or skips a row
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    periods = _plan_periods(db, {(owner or user).id for user, owner in rows})
    return {
        "items": [_row(user, owner, periods.get((owner or user).id), now) for user, owner in rows],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": max(ceil(total / page_size), 1),
    }


@router.get("/sessions")
def list_sessions(
    q: str = Query("", max_length=100),
    user_id: str = Query("", max_length=36),
    status: str = Query("all", pattern="^(all|active|active_now|idle|completed|expired)$"),
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    sort: str = Query("login", pattern="^(login|activity|duration)$"),
    order: str = Query("desc", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """Login activity for EVERY user (no filter on the caller). date_from / date_to are UTC calendar days, inclusive, applied to the
    login time. status: active = signed in with a valid token; active_now / idle split those by last activity (ACTIVE_NOW_MINUTES);
    completed = signed out; expired = lapsed without a recorded sign-out. Sorted by login time, last activity or duration."""
    now = datetime.utcnow()
    conds = []
    term = q.strip()[:100]
    if term:
        like = f"%{_escape_like(term)}%"
        conds.append(or_(User.name.ilike(like, escape="\\"), User.email.ilike(like, escape="\\")))
    if user_id:
        conds.append(UserSession.user_id == user_id)
    if status == "completed":
        conds.append(UserSession.ended_at.is_not(None))
    elif status == "expired":
        conds.append(and_(UserSession.ended_at.is_(None), UserSession.expires_at <= now))
    elif status in ("active", "active_now", "idle"):
        conds.append(and_(UserSession.ended_at.is_(None), UserSession.expires_at > now))
        threshold = now - timedelta(minutes=ACTIVE_NOW_MINUTES)
        if status == "active_now":
            conds.append(UserSession.last_seen_at >= threshold)
        elif status == "idle":
            conds.append(UserSession.last_seen_at < threshold)
    if date_from:
        conds.append(UserSession.created_at >= datetime.combine(date_from, time.min))
    if date_to:
        conds.append(UserSession.created_at < datetime.combine(date_to + timedelta(days=1), time.min))

    base = select(UserSession, User).join(User, User.id == UserSession.user_id).where(*conds)
    total = db.execute(select(func.count(UserSession.id)).join(User, User.id == UserSession.user_id).where(*conds)).scalar_one()
    dialect = db.get_bind().dialect.name
    if sort == "activity":
        key = UserSession.last_seen_at
    elif sort == "duration":  # expired sessions have no known duration, so they sort as the shortest
        key = case(
            (UserSession.ended_at.is_not(None), _epoch_diff(dialect, UserSession.ended_at, UserSession.created_at)),
            (UserSession.expires_at > now, _epoch_diff(dialect, literal(now), UserSession.created_at)),
            else_=-1.0,
        )
    else:
        key = UserSession.created_at
    order_col = key.asc() if order == "asc" else key.desc()
    rows = db.execute(base.order_by(order_col, UserSession.id).offset((page - 1) * page_size).limit(page_size)).all()
    return {
        "items": [_session_row(s, now, u) for s, u in rows],
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": max(ceil(total / page_size), 1),
        "tracking_started_at": _tracking_started(db),
    }


@router.get("/users/{user_id}")
def user_detail(user_id: str, db: Session = Depends(get_db)):
    now = datetime.utcnow()
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    owner = user.workspace_owner if user.owner_id else None
    plan_owner = owner or user

    invoices = (
        db.query(Invoice)
        .filter(Invoice.user_id == plan_owner.id)
        .order_by(Invoice.period_start.desc(), Invoice.created_at.desc())
        .all()
    )
    period = next((i for i in invoices if i.months > 0 and (i.status or "").lower() == "paid"), None)
    addon = _active_addon_invoice(db, plan_owner)
    limits = plans.get_plan(user)
    snap = usage_snapshot(db, user, now)
    owner_id = user.workspace_owner_id
    total_candidates = db.query(func.count(Candidate.id)).filter(Candidate.user_id == owner_id).scalar() or 0
    completed = (
        db.query(func.count(Candidate.id))
        .filter(Candidate.user_id == owner_id, Candidate.screening_status == "completed")
        .scalar()
        or 0
    )
    last_screened = db.query(func.max(Candidate.screened_on)).filter(Candidate.user_id == owner_id).scalar()
    members = db.query(func.count(User.id)).filter(User.owner_id == user.id).scalar() or 0

    # Only fields meant for an operator: never the password hash, the avatar image or any verification/reset token.
    return {
        "profile": {
            "id": user.id,
            "client_id": user.client_id,
            "name": user.name,
            "email": user.email,
            "company": user.company,
            "city": user.city,
            "country": user.country,
            "phone": user.phone,
            "created_at": user.created_at,
            "account_type": "Member" if owner else "Owner",
            "workspace_role": user.role or "Admin",
            "workspace_owner": {"id": owner.id, "name": owner.name, "email": owner.email} if owner else None,
            "workspace_members": members,
            "email_verified": bool(user.email_verified),
            "account_status": "Verified" if user.email_verified else "Unverified",
        },
        "subscription": {
            **_subscription(plan_owner, period, now),
            "limits": {
                "monthly_profiles": limits.monthly_profiles,
                "files_per_upload": limits.files_per_upload,
                "max_jobs": limits.max_jobs,
            },
            "advanced_intelligence": {
                "active": addon is not None,
                "until": (addon.period_start + timedelta(days=ADDON_DAYS)) if addon else None,
            },
        },
        "history": [
            {
                "number": i.number,
                "kind": "Plan purchase" if i.months > 0 else "Advanced Intelligence add-on",
                "plan_name": i.plan_name,
                "months": i.months,
                "advanced": bool(i.advanced),
                "status": i.status,
                "period_start": i.period_start,
                "period_end": i.period_end,
                "created_at": i.created_at,
            }
            for i in invoices
        ],
        "usage": {
            "cycle_start": snap["period_start"],
            "cycle_end": snap["period_end"],
            "screenings_this_cycle": snap["used"],
            "pending": snap["pending"],
            "monthly_limit": snap["limit"],
            "remaining": snap["remaining"],
            "jobs": plans.jobs_used(db, user),
            "max_jobs": limits.max_jobs,
            "candidates_total": int(total_candidates),
            "screenings_completed_total": int(completed),
            "last_screened_on": last_screened,
        },
        # This person's own logins (their own account, not the plan owner's), newest first, up to 25. Earlier logins were not recorded.
        "login_history": {
            "tracking_started_at": _tracking_started(db),
            "last_activity_at": db.execute(select(func.max(UserSession.last_seen_at)).where(UserSession.user_id == user.id)).scalar(),
            "active_sessions": db.execute(
                select(func.count(UserSession.id)).where(UserSession.user_id == user.id, UserSession.ended_at.is_(None), UserSession.expires_at > now)
            ).scalar_one(),
            "active_now_minutes": ACTIVE_NOW_MINUTES,
            "total": db.execute(select(func.count(UserSession.id)).where(UserSession.user_id == user.id)).scalar_one(),
            "items": [
                _session_row(s, now)
                for s in db.execute(select(UserSession).where(UserSession.user_id == user.id).order_by(UserSession.created_at.desc()).limit(25)).scalars()
            ],
        },
    }


_invoice_lock = threading.Lock()  # a double click must not record the same payment twice


class EnterpriseInvoiceRequest(BaseModel):
    amount: int = Field(ge=1, le=100_000_000, strict=True)  # whole rupees, the total the customer paid
    months: int = Field(ge=1, le=36, strict=True)
    start_date: date


@router.post("/users/{user_id}/enterprise-invoice", status_code=201)
def create_enterprise_invoice(
    user_id: str,
    payload: EnterpriseInvoiceRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_super_admin),
):
    now = datetime.utcnow()
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    if user.owner_id:
        raise HTTPException(status_code=400, detail="This is a team member. Create the invoice on the workspace owner's account.")
    if abs((payload.start_date - now.date()).days) > 1100:
        raise HTTPException(status_code=400, detail="Check the start date.")
    start = datetime.combine(payload.start_date, time.min)
    end = start + timedelta(days=DAYS_PER_MONTH * payload.months)
    if end <= now:
        raise HTTPException(status_code=400, detail="This period has already ended. Check the start date and months.")

    with _invoice_lock:
        overlapping = (
            db.query(Invoice)
            .filter(
                Invoice.user_id == user.id, Invoice.plan_id == "enterprise", Invoice.months > 0, func.lower(Invoice.status) == "paid",
                Invoice.period_start < end, Invoice.period_end > start,
            )
            .first()
        )
        if overlapping is not None:
            raise HTTPException(
                status_code=409,
                detail=f"Invoice {overlapping.number} already covers this period (until {overlapping.period_end:%d %b %Y}).",
            )
        invoice = Invoice(
            user_id=user.id,
            number=_next_number(db, now),
            plan_id="enterprise",
            plan_name="Enterprise",
            months=payload.months,
            advanced=False,
            subtotal=payload.amount,
            discount=0,
            add_on=0,
            total=payload.amount,
            period_start=start,
            period_end=end,
            bill_to={
                "name": user.name, "email": user.email, "company": user.company,
                "city": user.city, "country": user.country, "client_id": user.client_id,
            },
        )
        user.plan = "Enterprise"
        user.plan_status = "Active"
        db.add(invoice)
        db.commit()
        db.refresh(invoice)

    logging.getLogger(__name__).info("Enterprise invoice %s recorded for user %s by admin %s", invoice.number, user.id, admin.id)
    return {"number": invoice.number, "total": invoice.total, "months": invoice.months, "period_start": start, "period_end": end}
