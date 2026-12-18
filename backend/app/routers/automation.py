"""Per-user ON/OFF choices for the Automation Solutions agents.

Each row belongs to the signed-in user (taken from the token, never from the request), so one account's
choices can never read or change another's. The page only changes the saved choice; it does not run anything.
"""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import AutomationSetting, User

router = APIRouter(prefix="/api/automation", tags=["Automation"])

# Agents that can be switched. Keep in step with src/data/mockData.js (id 6, "AI Hiring Insights", is Coming Soon).
AGENT_IDS = {"1", "2", "3", "4", "5"}


class AgentToggle(BaseModel):
    enabled: bool


def _saved(db: Session, user_id: str) -> dict[str, bool]:
    rows = db.execute(select(AutomationSetting).where(AutomationSetting.user_id == user_id)).scalars().all()
    return {r.agent_id: bool(r.enabled) for r in rows if r.agent_id in AGENT_IDS}


@router.get("/agents")
def list_agent_settings(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Only the agents this user has switched at least once; the page uses its defaults for the rest."""
    return {"agents": _saved(db, user.id)}


@router.put("/agents/{agent_id}")
def set_agent_setting(agent_id: str, body: AgentToggle, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if agent_id not in AGENT_IDS:
        raise HTTPException(status_code=404, detail="Unknown automation agent.")
    for attempt in range(2):
        row = db.execute(
            select(AutomationSetting).where(AutomationSetting.user_id == user.id, AutomationSetting.agent_id == agent_id)
        ).scalar_one_or_none()
        if row is None:
            row = AutomationSetting(user_id=user.id, agent_id=agent_id, enabled=body.enabled)
            db.add(row)
        else:
            row.enabled = body.enabled
            row.updated_at = datetime.utcnow()
        try:
            db.commit()
            break
        except IntegrityError:
            # Two first-time saves raced; the other one won the insert, so redo this as an update.
            db.rollback()
            if attempt:
                raise HTTPException(status_code=409, detail="Could not save. Please try again.")
    return {"agentId": agent_id, "enabled": body.enabled}
