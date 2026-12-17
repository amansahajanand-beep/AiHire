"""Rejecting a candidate needs a written reason, enforced by the API (the dialog checks too, but is not the only guard)."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401
from app.auth import create_access_token, hash_password
from app.database import Base, get_db
from app.models import Candidate, Job, ScreenedProfile, User
from app.server import app


@pytest.fixture()
def env():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)

    def _db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _db
    db = Session()
    u = User(client_id="REJ-1", name="T", email="rej@x.com", hashed_password=hash_password("Passw0rd!x"), plan="Starter", email_verified=True)
    db.add(u)
    db.commit()
    job = Job(user_id=u.id, client_id=u.client_id, job_code="JOB-REJ", title="Dev", status="Published")
    db.add(job)
    db.commit()
    cand = Candidate(user_id=u.id, client_id=u.client_id, job_id=job.id, name="Legacy Cand", status="Pending")
    live = ScreenedProfile(client_id=u.client_id, job_code="JOB-REJ", candidate_name="Live Cand", applied_role="Dev",
                           my_recommendation="Recommended", summary="Good fit.")
    db.add_all([cand, live])
    db.commit()
    ids = {"legacy": cand.id, "live": live.row_id}
    headers = {"Authorization": f"Bearer {create_access_token(u.id)}"}
    db.close()
    yield TestClient(app), Session, headers, ids
    app.dependency_overrides.clear()


def _patch(client, headers, cid, body):
    return client.patch(f"/api/candidates/{cid}/workflow", json=body, headers=headers)


def _legacy(Session, cid):
    db = Session()
    c = db.get(Candidate, cid)
    out = (c.status, c.human_evaluation, c.human_note)
    db.close()
    return out


def _live(Session, rid):
    db = Session()
    r = db.get(ScreenedProfile, rid)
    out = (r.human_evaluation, r.summary)
    db.close()
    return out


@pytest.mark.parametrize("body", [
    {"humanEvaluation": "Rejected"},                           # no note at all
    {"humanEvaluation": "Rejected", "humanNote": ""},
    {"humanEvaluation": "Rejected", "humanNote": "   \n\t  "},  # spaces only
    {"humanEvaluation": "rejected", "humanNote": " "},          # any casing
    {"human_evaluation": "Rejected", "human_note": "  "},       # the snake_case spelling too
])
def test_reject_without_reason_is_blocked_and_nothing_changes(env, body):
    client, Session, h, ids = env
    r = _patch(client, h, ids["legacy"], body)
    assert r.status_code == 400 and r.json()["detail"] == "Rejection reason is required."
    assert _legacy(Session, ids["legacy"]) == ("Pending", None, None)
    r = _patch(client, h, ids["live"], body)
    assert r.status_code == 400
    assert _live(Session, ids["live"])[0] is None


def test_reject_with_reason_succeeds_and_status_changes(env):
    client, Session, h, ids = env
    r = _patch(client, h, ids["legacy"], {"humanEvaluation": "Rejected", "humanNote": "  Missing the required certification.  "})
    assert r.status_code == 200
    status, ev, note = _legacy(Session, ids["legacy"])
    assert status == "Rejected" and ev == "Rejected" and "certification" in note
    r = _patch(client, h, ids["live"], {"humanEvaluation": "Rejected", "humanNote": "Salary expectation too high."})
    assert r.status_code == 200
    ev, summary = _live(Session, ids["live"])
    assert ev == "Rejected" and "Salary expectation too high." in summary


def test_other_actions_keep_the_note_optional(env):
    client, Session, h, ids = env
    assert _patch(client, h, ids["legacy"], {"humanEvaluation": "Shortlisted"}).status_code == 200
    assert _legacy(Session, ids["legacy"])[0] == "Shortlisted"
    assert _patch(client, h, ids["legacy"], {"humanEvaluation": "Human Review", "humanNote": ""}).status_code == 200
    assert _patch(client, h, ids["live"], {"humanEvaluation": "Shortlisted", "humanNote": " "}).status_code == 200
    assert _patch(client, h, ids["legacy"], {"humanNote": "Just a remark"}).status_code == 200  # a note alone, no decision


def test_requires_login(env):
    client, _, _, ids = env
    assert client.patch(f"/api/candidates/{ids['legacy']}/workflow", json={"humanEvaluation": "Rejected", "humanNote": "x"}).status_code == 401
