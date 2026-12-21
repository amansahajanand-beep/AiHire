"""Creates (or refreshes) LOCAL-DEVELOPMENT test accounts, one per subscription plan (plus Free and Starter with Advanced Intelligence on), so each plan can be tried on its own.

    cd backend
    .venv\\Scripts\\python.exe scripts\\seed_test_accounts.py            # create what is missing, repair what drifted
    .venv\\Scripts\\python.exe scripts\\seed_test_accounts.py --reset    # also wipe these accounts' invoices first

Safe to run again: accounts are found by email, so nothing is duplicated.

What it does and does not do:
  * Passwords are hashed with the app's own hash_password (bcrypt). Plain text exists only in the ACCOUNTS table below.
  * Plans are recorded the way a real purchase is: create_invoice() for Starter / Growth (an invoice + the plan), create_addon_invoice()
    for Growth's Advanced Intelligence. Enterprise has no price on the Pricing page ("contact sales"), so it gets the plan name and a
    0-rupee add-on invoice. Free has no invoice at all.
  * The accounts are created with email_verified = True because they cannot receive the verification email (the .example domain
    does not exist). The login route still enforces verification for every other account; no auth code is changed.
  * tour_completed = True, so the first-login tour does not cover the screen while testing.
  * Refuses to run unless the backend database is a local SQLite file and APP_ENV is not production.
  * Advanced Intelligence lasts 30 days from the day it is recorded (same rule as the app). Run this script again after it
    expires and it records a fresh one.
"""

import argparse
import sys
from datetime import datetime, timedelta
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.auth import generate_client_id, hash_password, verify_password  # noqa: E402
from app.config import get_settings  # noqa: E402
from app.database import SessionLocal, _resolve_database_url  # noqa: E402
from app.models import Invoice, User  # noqa: E402
from app.routers.billing import (  # noqa: E402
    ADDON_DAYS,
    PurchaseRequest,
    _active_addon_invoice,
    _next_number,
    create_addon_invoice,
    create_invoice,
)

# plan_id is the billing key for plans that can be bought (starter, growth); None means the plan is assigned directly.
ACCOUNTS = [
    {"plan": "Free", "plan_id": None, "name": "Free Tester", "email": "free@hirescop.example", "password": "HireScop_Free@2026!", "advanced": False},
    {"plan": "Starter", "plan_id": "starter", "name": "Starter Tester", "email": "starter@hirescop.example", "password": "HireScop_Starter@2026!", "advanced": False},
    {"plan": "Growth", "plan_id": "growth", "name": "Growth Tester", "email": "growth@hirescop.example", "password": "HireScop_Growth@2026!", "advanced": True},
    {"plan": "Enterprise", "plan_id": None, "name": "Enterprise Tester", "email": "enterprise@hirescop.example", "password": "HireScop_Enterprise@2026!", "advanced": True},
    # Same plans with Advanced Intelligence switched on, to compare the locked and unlocked views side by side.
    {"plan": "Free", "plan_id": None, "name": "Free Advanced Tester", "email": "free-advanced@hirescop.example", "password": "HireScop_FreeAdv@2026!", "advanced": True},
    {"plan": "Starter", "plan_id": "starter", "name": "Starter Advanced Tester", "email": "starter-advanced@hirescop.example", "password": "HireScop_StarterAdv@2026!", "advanced": True},
    # Growth and Enterprise with Advanced Intelligence switched OFF (the main Growth and Enterprise accounts above have it on).
    {"plan": "Growth", "plan_id": "growth", "name": "Growth Inactive Tester", "email": "growth-inactive@hirescop.example", "password": "HireScop_GrowthOff@2026!", "advanced": False},
    {"plan": "Enterprise", "plan_id": None, "name": "Enterprise Inactive Tester", "email": "enterprise-inactive@hirescop.example", "password": "HireScop_EnterpriseOff@2026!", "advanced": False},
    # Opens the Admin Panel at /admin (is_super_admin). A normal Free account otherwise. LOCAL test login only: this script refuses to run
    # against a non-SQLite database or APP_ENV=production, so this password never reaches a real server. Real admins use make_super_admin.py.
    {"plan": "Free", "plan_id": None, "name": "Super Admin Tester", "email": "superadmin@hirescop.example", "password": "HireScop_Admin@2026!", "advanced": False, "super_admin": True},
]
COMPANY = "HireScop Testing"
PLAN_MONTHS = 3  # Starter / Growth invoices cover 3 months (84 days) from the day the script runs


def _guard() -> None:
    url = _resolve_database_url()
    env = get_settings().app_env.lower()
    if not url.startswith("sqlite") or env == "production":
        sys.exit(f"Refusing to run: this seeds LOCAL test data only (database is {url.split(':', 1)[0]}, APP_ENV={env}).")


def _bill_to(user: User) -> dict:
    return {"name": user.name, "email": user.email, "company": user.company, "city": user.city, "country": user.country, "client_id": user.client_id}


def _ensure_user(db, acct: dict, notes: list[str]) -> User:
    email = acct["email"].lower()
    user = db.query(User).filter(User.email == email).first()
    if user is None:
        client_id = generate_client_id()
        while db.query(User).filter(User.client_id == client_id).first():
            client_id = generate_client_id()
        user = User(
            client_id=client_id,
            name=acct["name"],
            email=email,
            hashed_password=hash_password(acct["password"]),
            company=COMPANY,
            email_verified=True,
            tour_completed=True,
            plan="Free",
            plan_status="Active",
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        notes.append("created")
        return user
    if not verify_password(acct["password"], user.hashed_password):
        user.hashed_password = hash_password(acct["password"])
        notes.append("password restored")
    if not user.email_verified:
        user.email_verified = True
        notes.append("marked verified")
    if not user.tour_completed:
        user.tour_completed = True
    if user.owner_id:
        user.owner_id = None  # a test account owns its own workspace
        notes.append("detached from another workspace")
    db.commit()
    return user


def _ensure_plan(db, user: User, acct: dict, notes: list[str]) -> None:
    now = datetime.utcnow()
    plan_id = acct["plan_id"]
    if plan_id is None:  # Free, Enterprise: assigned directly (no purchasable plan)
        if user.plan != acct["plan"] or user.plan_status != "Active":
            user.plan, user.plan_status = acct["plan"], "Active"
            db.commit()
            notes.append(f"plan set to {acct['plan']}")
        return
    running = (
        db.query(Invoice)
        .filter(Invoice.user_id == user.id, Invoice.plan_id == plan_id, Invoice.months > 0, Invoice.period_end > now)
        .first()
    )
    if running is None:
        create_invoice(db, user, PurchaseRequest(plan_id=plan_id, months=PLAN_MONTHS, advanced=False))
        notes.append(f"{acct['plan']} plan invoice recorded ({PLAN_MONTHS} months)")
    elif user.plan != acct["plan"] or user.plan_status != "Active":
        user.plan, user.plan_status = acct["plan"], "Active"
        db.commit()
        notes.append(f"plan set to {acct['plan']}")


def _ensure_addon(db, user: User, acct: dict, notes: list[str]) -> None:
    active = _active_addon_invoice(db, user)
    if acct["advanced"]:
        if active is not None:
            return
        if acct["plan_id"]:  # Growth: the app's own add-on-only invoice
            create_addon_invoice(db, user)
        else:  # Free and Enterprise have no add-on price, so the invoice is recorded at 0 rupees
            start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
            db.add(Invoice(
                user_id=user.id, number=_next_number(db, start), plan_id=acct["plan"].lower(), plan_name=acct["plan"], months=0,
                advanced=True, subtotal=0, discount=0, add_on=0, total=0, period_start=start,
                period_end=start + timedelta(days=ADDON_DAYS), bill_to=_bill_to(user),
            ))
            db.commit()
        notes.append("Advanced Intelligence recorded (30 days)")
    elif active is not None:
        notes.append(f"NOTE: Advanced Intelligence is active ({active.number}); it should be off. Run with --reset to clear it")


def main() -> None:
    parser = argparse.ArgumentParser(description="Create or refresh the local plan test accounts.")
    parser.add_argument("--reset", action="store_true", help="delete these accounts' invoices first, then rebuild them")
    args = parser.parse_args()
    _guard()

    db = SessionLocal()
    try:
        if args.reset:
            ids = [u.id for u in db.query(User).filter(User.email.in_([a["email"].lower() for a in ACCOUNTS])).all()]
            if ids:
                removed = db.query(Invoice).filter(Invoice.user_id.in_(ids)).delete(synchronize_session=False)
                for u in db.query(User).filter(User.id.in_(ids)).all():
                    u.plan, u.plan_status = "Free", "Active"
                db.commit()
                print(f"--reset: removed {removed} invoice(s) from the test accounts.")
        print(f"{'Plan':<11}{'Email':<31}{'Advanced':<10}Result")
        for acct in ACCOUNTS:
            notes: list[str] = []
            user = _ensure_user(db, acct, notes)
            if acct.get("super_admin") and not user.is_super_admin:
                user.is_super_admin = True
                db.commit()
                notes.append("Admin Panel access granted")
            _ensure_plan(db, user, acct, notes)
            _ensure_addon(db, user, acct, notes)
            db.refresh(user)
            has_addon = _active_addon_invoice(db, user) is not None
            print(f"{user.plan:<11}{user.email:<31}{'ON' if has_addon else 'off':<10}{'; '.join(notes) or 'already up to date'}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
