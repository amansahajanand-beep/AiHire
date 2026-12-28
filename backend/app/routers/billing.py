"""Plan purchases and their invoices.

Prices live here (not in the request) so a client can never choose its own amount. They mirror
src/pages/pricing/content.js (DURATION.plans / options); keep the two in step.
"""

import threading
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, computed_field
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.deps import get_current_user
from app.models import Invoice, User
from app.plans import ADDON_DAYS, active_advanced_intelligence_invoice

router = APIRouter(prefix="/api/billing", tags=["Billing"])

# One subscription month is exactly 28 days (see src/utils/planDuration.js).
DAYS_PER_MONTH = 28
PLANS = {
    "starter": {"name": "Starter", "monthly": 699, "add_on": 299},
    "growth": {"name": "Growth", "monthly": 1599, "add_on": 199},
}
DISCOUNT_PCT = {3: 0, 6: 15, 12: 20}


class PurchaseRequest(BaseModel):
    plan_id: str
    months: int
    advanced: bool = False


class InvoiceOut(BaseModel):
    id: str
    number: str
    plan_id: str
    plan_name: str
    months: int
    advanced: bool
    subtotal: int
    discount: int
    add_on: int
    total: int
    currency: str
    status: str
    period_start: datetime
    period_end: datetime
    bill_to: dict
    created_at: datetime

    model_config = {"from_attributes": True}

    @computed_field
    @property
    def advanced_expires_at(self) -> datetime | None:
        if not self.advanced:
            return None
        if self.months == 0:
            return self.period_end
        start = self.period_start.replace(hour=0, minute=0, second=0, microsecond=0)
        return start + timedelta(days=ADDON_DAYS)

    @computed_field
    @property
    def advanced_active(self) -> bool:
        expires_at = self.advanced_expires_at
        if not self.advanced or self.status.lower() != "paid" or expires_at is None:
            return False
        start = self.period_start.replace(hour=0, minute=0, second=0, microsecond=0)
        return start <= datetime.utcnow() < expires_at

    @computed_field
    @property
    def advanced_checked_at(self) -> datetime | None:
        return datetime.utcnow() if self.advanced else None


def _next_number(db: Session, now: datetime) -> str:
    prefix = f"HS-{now.year}-"
    count = db.query(func.count(Invoice.id)).filter(Invoice.number.like(f"{prefix}%")).scalar() or 0
    return f"{prefix}{count + 1:06d}"


def _active_addon_invoice(db: Session, user: User, today: datetime | None = None):
    """The paid invoice whose 30-day Advanced Intelligence entitlement is still active, if any."""
    return active_advanced_intelligence_invoice(db, user, today)


# Plans that may buy Advanced Intelligence on its own (without buying or renewing the plan). 
# Who can buy the add-on on its own, and the 30-day price. Free never qualifies. Enterprise's plan itself is sold by sales (it is not in
# PLANS), but its add-on has the listed price.
ADDON_ONLY_PRICES = {"starter": 299, "growth": 199, "enterprise": 499}
ADDON_ONLY_NAMES = {"starter": "Starter", "growth": "Growth", "enterprise": "Enterprise"}
_addon_lock = threading.Lock()  # one add-on purchase at a time, so two requests can never both pass the "already active" check


def create_addon_invoice(db: Session, user: User) -> Invoice:
    """Records an Advanced Intelligence-only invoice (30 days, the plan's own add-on price). The plan is not touched.

    Like create_invoice, call this only from the payment-success handler; the only caller today is the development-only
    test route below. The invoice has months = 0 (no plan period), so the billing cycle and renewal date, which are
    read from invoices that have plan months, do not move.
    """
    plan_id = str(user.plan or "").lower()
    price = ADDON_ONLY_PRICES.get(plan_id)
    if price is None:
        raise HTTPException(status_code=400, detail="Advanced Intelligence cannot be bought on its own on your plan.")
    if user.plan_status != "Active":
        raise HTTPException(status_code=400, detail="Your plan is not active.")
    now = datetime.utcnow()
    start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    with _addon_lock:
        db.refresh(user)
        if _active_addon_invoice(db, user) is not None:
            raise HTTPException(status_code=400, detail="Advanced Intelligence is already active on your account. You can buy it again after it expires.")
        invoice = Invoice(
            user_id=user.id,
            number=_next_number(db, now),
            plan_id=plan_id,
            plan_name=ADDON_ONLY_NAMES[plan_id],
            months=0,
            advanced=True,
            subtotal=0,
            discount=0,
            add_on=price,
            total=price,
            period_start=start,
            period_end=start + timedelta(days=ADDON_DAYS),
            bill_to={
                "name": user.name,
                "email": user.email,
                "company": user.company,
                "city": user.city,
                "country": user.country,
                "client_id": user.client_id,
            },
        )
        db.add(invoice)
        db.commit()
        db.refresh(invoice)
        return invoice


def create_invoice(db: Session, user: User, payload: PurchaseRequest) -> Invoice:
    """Records the invoice and activates the plan.

    Call this only from the payment-success handler (gateway webhook or verified callback). There is deliberately no
    public purchase route: one would let any signed-in user activate a plan without paying.
    """
    plan = PLANS.get(payload.plan_id)
    if plan is None or payload.months not in DISCOUNT_PCT:
        raise HTTPException(status_code=400, detail="Unknown plan or duration")

    # The add-on lasts ADDON_DAYS from the purchase date and cannot be bought again while it is still active.
    # (Same rule for every plan; the price below is always the one for the plan being bought, never a client value.)
    if payload.advanced and _active_addon_invoice(db, user) is not None:
        raise HTTPException(status_code=400, detail="Advanced Intelligence is already active on your account. You can buy it again after it expires.")

    subtotal = plan["monthly"] * payload.months
    discount = round(subtotal * DISCOUNT_PCT[payload.months] / 100)
    add_on = plan["add_on"] if payload.advanced else 0
    now = datetime.utcnow()
    start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    invoice = Invoice(
        user_id=user.id,
        number=_next_number(db, now),
        plan_id=payload.plan_id,
        plan_name=plan["name"],
        months=payload.months,
        advanced=payload.advanced,
        subtotal=subtotal,
        discount=discount,
        add_on=add_on,
        total=subtotal - discount + add_on,
        period_start=start,
        period_end=start + timedelta(days=DAYS_PER_MONTH * payload.months),
        bill_to={
            "name": user.name,
            "email": user.email,
            "company": user.company,
            "city": user.city,
            "country": user.country,
            "client_id": user.client_id,
        },
    )
    user.plan = plan["name"]
    user.plan_status = "Active"
    db.add(invoice)
    db.commit()
    db.refresh(invoice)
    return invoice


def _owner_only(user: User) -> None:
    """The plan belongs to the workspace owner; an invited member works under it and cannot change or buy it."""
    if user.owner_id:
        raise HTTPException(status_code=403, detail="Only the workspace owner can change the plan.")


@router.post("/test-purchase", response_model=InvoiceOut, status_code=201)
def test_purchase(payload: PurchaseRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Local testing only (ALLOW_TEST_PURCHASES=true). Behaves as if a payment succeeded; absent in production."""
    if not get_settings().allow_test_purchases:
        raise HTTPException(status_code=404, detail="Not found")
    _owner_only(user)
    return create_invoice(db, user, payload)


@router.post("/test-purchase-addon", response_model=InvoiceOut, status_code=201)
def test_purchase_addon(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Local testing only (ALLOW_TEST_PURCHASES=true): Advanced Intelligence on its own, as if payment succeeded."""
    if not get_settings().allow_test_purchases:
        raise HTTPException(status_code=404, detail="Not found")
    _owner_only(user)
    return create_addon_invoice(db, user)


@router.get("/invoices", response_model=list[InvoiceOut])
def list_invoices(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return db.query(Invoice).filter(Invoice.user_id == user.id).order_by(Invoice.created_at.desc()).all()


@router.get("/invoices/{invoice_id}", response_model=InvoiceOut)
def get_invoice(invoice_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    invoice = db.get(Invoice, invoice_id)
    if invoice is None or invoice.user_id != user.id:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return invoice
