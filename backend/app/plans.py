"""
Plan entitlements. Source of truth: the pricing page (src/pages/pricing/content.js).
Keep the two in sync when prices or limits change.
"""
from dataclasses import dataclass
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models import Candidate, Job, User


@dataclass(frozen=True)
class PlanLimits:
    key: str
    name: str
    monthly_profiles: int | None  # None = unlimited
    files_per_upload: int  # "CVs analyzed in single scanning"
    max_jobs: int | None  # None = unlimited
    allowed_extensions: tuple[str, ...]
    hundred_point_evaluation: bool  # core feature; Advanced Intelligence add-on can unlock it on paid plans


_PDF = (".pdf",)
_PDF_DOCS = (".pdf", ".doc", ".docx")

PLANS: dict[str, PlanLimits] = {
    # The pricing design shows no "single scanning" row for Free; 10 matches its monthly allowance.
    "free": PlanLimits("free", "Free", 10, 10, None, _PDF, False),
    "starter": PlanLimits("starter", "Starter", 100, 10, 10, _PDF, False),
    "growth": PlanLimits("growth", "Growth", 300, 50, 20, _PDF_DOCS, True),
    "enterprise": PlanLimits("enterprise", "Enterprise", 1000, 100, None, _PDF_DOCS, True),
}

DEFAULT_PLAN = "free"


def get_plan(user: User) -> PlanLimits:
    """Unknown or legacy plan names (e.g. the old 'Pro' default) fall back to Free."""
    return PLANS.get((user.workspace_plan_owner.plan or "").strip().lower(), PLANS[DEFAULT_PLAN])


def _month_start() -> datetime:
    now = datetime.utcnow()
    return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def profiles_used_this_month(db: Session, user: User) -> int:
    return (
        db.query(Candidate)
        .filter(Candidate.user_id == user.workspace_owner_id, Candidate.created_at >= _month_start())
        .count()
    )


def jobs_used(db: Session, user: User) -> int:
    return db.query(Job).filter(Job.user_id == user.workspace_owner_id).count()


def usage_summary(db: Session, user: User) -> dict:
    plan = get_plan(user)
    used = profiles_used_this_month(db, user)
    return {
        "plan": plan.name,
        "plan_status": user.workspace_plan_owner.plan_status,
        "limits": {
            "monthly_profiles": plan.monthly_profiles,
            "files_per_upload": plan.files_per_upload,
            "max_jobs": plan.max_jobs,
            "allowed_extensions": list(plan.allowed_extensions),
            "hundred_point_evaluation": plan.hundred_point_evaluation,
        },
        "usage": {
            "profiles_this_month": used,
            "profiles_remaining": None if plan.monthly_profiles is None else max(plan.monthly_profiles - used, 0),
            "jobs": jobs_used(db, user),
        },
    }


def _require_active(user: User) -> None:
    if (user.workspace_plan_owner.plan_status or "").lower() != "active":
        raise HTTPException(status_code=402, detail="Your plan is not active. Renew it to continue.")


def check_upload_allowed(db: Session, user: User, filenames: list[str]) -> None:
    """Raises HTTPException when the upload breaks the user's plan limits."""
    _require_active(user)
    plan = get_plan(user)

    if len(filenames) > plan.files_per_upload:
        raise HTTPException(
            status_code=400,
            detail=f"Your {plan.name} plan allows {plan.files_per_upload} resumes per upload. "
            "Upgrade to scan more at once.",
        )

    for name in filenames:
        if not name.lower().endswith(plan.allowed_extensions):
            allowed = ", ".join(e.lstrip(".").upper() for e in plan.allowed_extensions)
            raise HTTPException(
                status_code=400,
                detail=f"{name}: your {plan.name} plan supports {allowed} resumes only.",
            )

    if plan.monthly_profiles is not None:
        used = profiles_used_this_month(db, user)
        remaining = max(plan.monthly_profiles - used, 0)
        if len(filenames) > remaining:
            raise HTTPException(
                status_code=402,
                detail=f"Monthly limit reached: {used} of {plan.monthly_profiles} profiles used on the "
                f"{plan.name} plan ({remaining} left). Upgrade, or wait for next month's reset.",
            )


def check_job_allowed(db: Session, user: User) -> None:
    _require_active(user)
    plan = get_plan(user)
    if plan.max_jobs is not None and jobs_used(db, user) >= plan.max_jobs:
        raise HTTPException(
            status_code=402,
            detail=f"Your {plan.name} plan allows {plan.max_jobs} jobs. Upgrade to create more.",
        )
