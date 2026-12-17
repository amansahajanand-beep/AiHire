"""The dashboard's AI time is the real elapsed screening time: windows of resumes screened in parallel are merged."""

from datetime import datetime, timedelta

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401
from app.database import Base
from app.models import Candidate, Job, User
from app.routers.screening import _compute_ai_productivity

T0 = datetime(2026, 12, 14, 10, 0, 0)


def make_db(windows):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = sessionmaker(bind=engine)()
    u = User(client_id="c1", name="A", email="a@example.com", hashed_password="x", email_verified=True)
    db.add(u)
    db.commit()
    j = Job(job_code="JOB-1", user_id=u.id, client_id="c1", title="T")
    db.add(j)
    db.commit()
    for start, end in windows:
        db.add(Candidate(user_id=u.id, client_id="c1", job_id=j.id, created_at=start, screened_on=end, screening_status="completed"))
    db.commit()
    return db, u.id


def test_100_resumes_uploaded_together_and_done_in_2_minutes_count_as_2_minutes():
    # all uploaded at 10:00:00; results arrive evenly over the next 120 seconds
    windows = [(T0, T0 + timedelta(seconds=1.2 * (i + 1))) for i in range(100)]
    db, uid = make_db(windows)
    r = _compute_ai_productivity(db, uid)
    assert r["timedCandidates"] == 100
    assert r["totalAiSeconds"] == 120.0
    assert r["avgAiSeconds"] == 1.2
    assert r["timeSavedHours"] == round(100 * 7 / 60 - 120 / 3600, 3)  # 7 manual minutes per resume (11 h 40 min for 100), minus the AI's 2 minutes
    assert round(r["timeSavedHours"], 1) == 11.6


def test_separate_batches_add_up_and_gaps_are_not_counted():
    db, uid = make_db([(T0, T0 + timedelta(seconds=60)), (T0 + timedelta(hours=3), T0 + timedelta(hours=3, seconds=30))])
    r = _compute_ai_productivity(db, uid)
    assert r["totalAiSeconds"] == 90.0 and r["timedCandidates"] == 2 and r["avgAiSeconds"] == 45.0


def test_overlapping_windows_merge_once():
    db, uid = make_db([(T0, T0 + timedelta(seconds=40)), (T0 + timedelta(seconds=20), T0 + timedelta(seconds=70))])
    assert _compute_ai_productivity(db, uid)["totalAiSeconds"] == 70.0


def test_no_candidates_is_zero_and_bad_windows_are_skipped():
    db, uid = make_db([])
    assert _compute_ai_productivity(db, uid)["totalAiSeconds"] == 0.0
    db2, uid2 = make_db([(T0, T0 - timedelta(seconds=5)), (T0, T0 + timedelta(hours=3))])  # negative and over the 2-hour cap
    r = _compute_ai_productivity(db2, uid2)
    assert r["timedCandidates"] == 0 and r["totalAiSeconds"] == 0.0 and r["timeSavedHours"] == 0.0
