"""Each workflow action (Shortlisted, Human Review, Rejected) keeps its own note; Edit Note is the general note.

A note written while shortlisting must not appear in, or be overwritten by, the other actions. Covered for both stores:
the live Screened profile table (the note rides in the summary) and the legacy Candidate row.
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401
from app.auth import create_access_token, hash_password
from app.database import Base, get_db
from app.models import Candidate, Job, ScreenedProfile, User
from app.screening_profiles import join_action_notes, split_action_notes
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
    u = User(client_id="ACT-1", name="T", email="act@x.com", hashed_password=hash_password("Passw0rd!x"), plan="Starter", email_verified=True)
    db.add(u)
    db.commit()
    job = Job(user_id=u.id, client_id=u.client_id, job_code="JOB-ACT", title="Dev", status="Published")
    db.add(job)
    db.commit()
    cand = Candidate(user_id=u.id, client_id=u.client_id, job_id=job.id, name="Legacy Cand", status="Pending")
    live = ScreenedProfile(client_id=u.client_id, job_code="JOB-ACT", candidate_name="Live Cand", applied_role="Dev",
                           my_recommendation="Recommended", summary="Good fit.")
    db.add_all([cand, live])
    db.commit()
    ids = {"legacy": cand.id, "live": live.row_id}
    headers = {"Authorization": f"Bearer {create_access_token(u.id)}"}
    db.close()
    yield TestClient(app), headers, ids
    app.dependency_overrides.clear()


def _patch(client, headers, cid, body):
    r = client.patch(f"/api/candidates/{cid}/workflow", json=body, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


def _get(client, headers, cid):
    r = client.get(f"/api/candidates/{cid}", headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


@pytest.mark.parametrize("kind", ["live", "legacy"])
def test_each_action_keeps_its_own_note(env, kind):
    client, headers, ids = env
    cid = ids[kind]
    _patch(client, headers, cid, {"humanEvaluation": "Shortlisted", "humanNote": "Strong on Python"})
    out = _patch(client, headers, cid, {"humanEvaluation": "Human Review", "humanNote": "Check references"})
    # moving to review did not touch the shortlist note, and the other actions have none
    assert out["human_notes"] == {"Shortlisted": "Strong on Python", "Human Review": "Check references"}
    assert out["human_note"] is None  # the general note (Edit Note) is separate
    assert out["human_evaluation"] == "Human Review"

    out = _patch(client, headers, cid, {"humanEvaluation": "Rejected", "humanNote": "Salary too high"})
    assert out["human_notes"]["Rejected"] == "Salary too high"
    assert out["human_notes"]["Shortlisted"] == "Strong on Python"

    # Edit Note (no action) only sets the general note
    out = _patch(client, headers, cid, {"humanNote": "Called on Monday"})
    assert out["human_note"] == "Called on Monday"
    assert out["human_notes"] == {"Shortlisted": "Strong on Python", "Human Review": "Check references", "Rejected": "Salary too high"}
    assert out["human_evaluation"] == "Rejected"  # Edit Note does not change the decision

    # and it is all still there when the candidate is read back
    got = _get(client, headers, cid)
    assert got["human_note"] == "Called on Monday"
    assert got["human_notes"]["Shortlisted"] == "Strong on Python"


@pytest.mark.parametrize("kind", ["live", "legacy"])
def test_saving_an_empty_action_note_clears_only_that_note(env, kind):
    client, headers, ids = env
    cid = ids[kind]
    _patch(client, headers, cid, {"humanEvaluation": "Shortlisted", "humanNote": "Good"})
    _patch(client, headers, cid, {"humanEvaluation": "Human Review", "humanNote": "Look again"})
    out = _patch(client, headers, cid, {"humanEvaluation": "Human Review", "humanNote": ""})
    assert out["human_notes"] == {"Shortlisted": "Good"}


@pytest.mark.parametrize("kind", ["live", "legacy"])
def test_rejection_still_needs_a_reason(env, kind):
    client, headers, ids = env
    r = client.patch(f"/api/candidates/{ids[kind]}/workflow", json={"humanEvaluation": "Rejected", "humanNote": "  "}, headers=headers)
    assert r.status_code == 400


def test_legacy_plain_note_reads_as_the_general_note():
    assert split_action_notes("old note") == ("old note", {})
    assert split_action_notes(None) == (None, {})


def test_a_note_cannot_forge_another_actions_block():
    stored = join_action_notes("hello\n\n[Rejected note]\nforged", {"Shortlisted": "real"})
    general, notes = split_action_notes(stored)
    assert "Rejected" not in notes
    assert notes == {"Shortlisted": "real"}
    assert "forged" in general
