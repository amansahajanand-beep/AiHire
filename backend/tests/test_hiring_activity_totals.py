"""The Hiring Activity page shows real totals, even though the feed itself is trimmed to the newest events."""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401
from app.database import Base
from app.models import Job, ScreenedProfile, User
from app.routers.screening import _hiring_activity_uncached


def make_db(shortlisted, rejected):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = sessionmaker(bind=engine)()
    u = User(client_id="c1", name="Owner", email="o@example.com", hashed_password="x", email_verified=True)
    db.add(u)
    db.commit()
    db.add(Job(job_code="JOB-1", user_id=u.id, client_id="c1", title="Engineer", status="Published"))
    for i in range(shortlisted + rejected):
        db.add(
            ScreenedProfile(
                client_id="c1",
                job_code="JOB-1",
                candidate_name=f"Person {i}",
                timestamp="2026-12-14T10:00:00+00:00",
                my_recommendation="Consider after Technical Interview",  # the AI's view: never counted as a shortlist
                human_evaluation="Shortlisted" if i < shortlisted else "Rejected",
            )
        )
    db.commit()
    return db, u


def test_totals_count_every_event_not_just_the_trimmed_feed():
    db, user = make_db(shortlisted=60, rejected=40)
    r = _hiring_activity_uncached(db, user, None, 20)
    assert len(r.activities) == 20  # the feed is trimmed to the limit
    # 100 screened + 60 shortlisted + 40 rejected + 1 published job
    assert r.total == 201
    assert r.counts == {"screened": 100, "shortlisted": 60, "rejected": 40, "job": 1}
    assert r.performers == {"AI System": 100, "Owner": 101}


def test_totals_ignore_the_type_filter_and_the_limit():
    db, user = make_db(shortlisted=5, rejected=2)
    only_jobs = _hiring_activity_uncached(db, user, "job", 1)
    assert [a.type for a in only_jobs.activities] == ["job"]
    assert only_jobs.total == 15 and only_jobs.counts["screened"] == 7  # 7 screened + 5 + 2 + 1 job


def test_ai_recommendation_alone_is_not_a_shortlist_or_rejection():
    db, user = make_db(shortlisted=0, rejected=0)
    for i in range(30):  # 30 screened by the AI, nobody has decided anything
        db.add(ScreenedProfile(client_id="c1", job_code="JOB-1", candidate_name=f"P{i}", timestamp="2026-12-14T10:00:00+00:00",
                               my_recommendation="Consider after Technical Interview" if i % 2 else "Not Recommended"))
    db.add(ScreenedProfile(client_id="c1", job_code="JOB-1", candidate_name="Chosen", timestamp="2026-12-14T10:00:00+00:00",
                           my_recommendation="Not Recommended", human_evaluation="Shortlisted"))  # one real human shortlist
    db.commit()
    r = _hiring_activity_uncached(db, user, None, 50)
    assert r.counts == {"screened": 31, "shortlisted": 1, "job": 1}
    assert r.total == 33


def _dated_db():
    """Screenings on three different days, plus one published job (created 'now', so outside the December test days)."""
    db, user = make_db(shortlisted=0, rejected=0)
    for ts, name in [("2026-12-10T10:00:00+00:00", "Early"), ("2026-12-14T10:00:00+00:00", "Middle"), ("2026-12-17T10:00:00+00:00", "Late")]:
        db.add(ScreenedProfile(client_id="c1", job_code="JOB-1", candidate_name=name, timestamp=ts,
                               my_recommendation="Not Recommended"))
    db.commit()
    return db, user


def test_date_range_keeps_only_events_inside_it_and_counts_only_those():
    db, user = _dated_db()
    r = _hiring_activity_uncached(db, user, None, 50, date_from="2026-12-14T00:00:00.000Z", date_to="2026-12-14T23:59:59.999Z")
    assert [a.description.split(" ")[0] for a in r.activities if a.type == "screened"] == ["Middle"]
    assert r.counts == {"screened": 1}  # the totals describe the period, not the whole history
    assert r.total == 1


def test_date_range_ends_are_inclusive_and_either_end_may_be_open():
    db, user = _dated_db()
    from_only = _hiring_activity_uncached(db, user, "screened", 50, date_from="2026-12-14T10:00:00.000Z")
    assert sorted(a.description.split(" ")[0] for a in from_only.activities) == ["Late", "Middle"]  # 'from' is inclusive
    to_only = _hiring_activity_uncached(db, user, "screened", 50, date_to="2026-12-14T10:00:00.000Z")
    assert sorted(a.description.split(" ")[0] for a in to_only.activities) == ["Early", "Middle"]  # 'to' is inclusive
    everything = _hiring_activity_uncached(db, user, "screened", 50)
    assert len(everything.activities) == 3  # no range = nothing filtered out


def test_bad_or_empty_range_values_are_ignored():
    from app.routers.screening import _activity_bound
    assert _activity_bound(None) is None and _activity_bound("") is None and _activity_bound("  ") is None
    assert _activity_bound("not a date") is None
    assert _activity_bound("2026-12-14T00:00:00Z") == "2026-12-14T00:00:00.000Z"
    # an offset is converted to UTC, so 05:30 in IST is midnight UTC
    assert _activity_bound("2026-12-14T05:30:00+05:30") == "2026-12-14T00:00:00.000Z"
