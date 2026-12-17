"""A job can have several employment types. The DB column stays one string; the API takes and returns a list."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import employment_types as et
from app import models  # noqa: F401
from app.auth import create_access_token, hash_password
from app.database import Base, get_db
from app.models import Job, User
from app.routers import jobs as jobs_router
from app.server import app


@pytest.fixture()
def env(monkeypatch):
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
    monkeypatch.setattr(jobs_router, "_index_job_safely", lambda *a, **k: None)
    monkeypatch.setattr(jobs_router, "invalidate_client", lambda *_: None)
    db = Session()
    u = User(client_id="CLI-ET", name="T", email="et@x.com", hashed_password=hash_password("Passw0rd!x"), plan="Growth", email_verified=True)
    db.add(u)
    db.commit()
    headers = {"Authorization": f"Bearer {create_access_token(u.id)}"}
    yield TestClient(app), Session, headers, u
    app.dependency_overrides.clear()


def _stored(Session, job_id):
    db = Session()
    try:
        return db.query(Job).filter(Job.id == job_id).first().employment_type
    finally:
        db.close()


def _create(client, headers, **extra):
    return client.post("/api/jobs", json={"title": "Backend Engineer", **extra}, headers=headers)


def test_unit_normalize_and_parse():
    assert et.normalize(None) == ["Full-time"]
    assert et.normalize([]) == ["Full-time"]
    assert et.normalize("contract") == ["Contract"]
    assert et.normalize("Contract, full-time") == ["Full-time", "Contract"]  # fixed option order, canonical case
    assert et.normalize(["Internship", "Internship", " Part-time "]) == ["Part-time", "Internship"]  # de-duplicated
    with pytest.raises(ValueError):
        et.normalize(["Full-time", "Hybrid"])
    assert et.parse("Full-time, Contract") == ["Full-time", "Contract"]
    assert et.parse("Contract") == ["Contract"]
    assert et.parse("Hybrid") == ["Hybrid"]  # an unknown legacy value is still readable
    assert et.parse(None) == ["Full-time"] and et.parse("") == ["Full-time"]


def test_create_with_one_type_as_a_string_still_works(env):
    client, Session, h, _ = env
    r = _create(client, h, employmentType="Contract")
    assert r.status_code == 201
    assert r.json()["employment_type"] == "Contract" and r.json()["employment_types"] == ["Contract"]
    assert _stored(Session, r.json()["id"]) == "Contract"


def test_create_with_one_type_in_a_list(env):
    client, Session, h, _ = env
    r = _create(client, h, employmentTypes=["Part-time"])
    assert r.status_code == 201 and r.json()["employment_types"] == ["Part-time"]


def test_create_with_two_types(env):
    client, Session, h, _ = env
    r = _create(client, h, employmentTypes=["Contract", "Full-time"])
    assert r.status_code == 201
    assert r.json()["employment_types"] == ["Full-time", "Contract"]
    assert r.json()["employment_type"] == "Full-time, Contract"
    assert _stored(Session, r.json()["id"]) == "Full-time, Contract"


def test_create_with_three_and_all_four_types(env):
    client, Session, h, _ = env
    three = _create(client, h, employmentTypes=["Full-time", "Part-time", "Contract"])
    assert three.status_code == 201 and three.json()["employment_types"] == ["Full-time", "Part-time", "Contract"]
    four = _create(client, h, employmentTypes=["Internship", "Contract", "Part-time", "Full-time"])
    assert four.status_code == 201
    assert four.json()["employment_types"] == ["Full-time", "Part-time", "Contract", "Internship"]
    assert len(_stored(Session, four.json()["id"])) <= 50  # fits the existing String(50) column: no migration needed


def test_create_defaults_to_full_time(env):
    client, _, h, _ = env
    assert _create(client, h).json()["employment_types"] == ["Full-time"]
    assert _create(client, h, employmentTypes=[]).json()["employment_types"] == ["Full-time"]


def test_unknown_type_is_rejected(env):
    client, _, h, _ = env
    assert _create(client, h, employmentTypes=["Full-time", "Hybrid"]).status_code == 422
    assert _create(client, h, employmentType="Freelance").status_code == 422


def test_existing_single_value_jobs_still_read_correctly(env):
    client, Session, h, u = env
    db = Session()
    old = Job(user_id=u.id, client_id=u.client_id, job_code="JOB-OLD1", title="Legacy", employment_type="Internship", status="Published")
    odd = Job(user_id=u.id, client_id=u.client_id, job_code="JOB-OLD2", title="Odd legacy", employment_type="Hybrid", status="Published")
    db.add_all([old, odd])
    db.commit()
    one = client.get(f"/api/jobs/{old.id}", headers=h).json()
    assert one["employment_type"] == "Internship" and one["employment_types"] == ["Internship"]
    listed = {j["title"]: j for j in client.get("/api/jobs", headers=h).json()}
    assert listed["Legacy"]["employment_types"] == ["Internship"]
    assert listed["Odd legacy"]["employment_types"] == ["Hybrid"]  # an unknown legacy value does not break the read


def test_edit_adds_and_removes_types(env):
    client, Session, h, _ = env
    job = _create(client, h, employmentTypes=["Full-time", "Contract"]).json()
    # reading it back for the edit form gives both
    assert client.get(f"/api/jobs/{job['id']}", headers=h).json()["employment_types"] == ["Full-time", "Contract"]
    more = client.patch(f"/api/jobs/{job['id']}", json={"employmentTypes": ["Full-time", "Contract", "Internship"]}, headers=h)
    assert more.status_code == 200 and more.json()["employment_types"] == ["Full-time", "Contract", "Internship"]
    fewer = client.patch(f"/api/jobs/{job['id']}", json={"employmentTypes": ["Contract"]}, headers=h)  # a type deselected
    assert fewer.json()["employment_types"] == ["Contract"] and _stored(Session, job["id"]) == "Contract"
    legacy_style = client.patch(f"/api/jobs/{job['id']}", json={"employmentType": "Part-time"}, headers=h)
    assert legacy_style.json()["employment_types"] == ["Part-time"]


def test_edit_without_the_field_leaves_it_alone_and_bad_values_are_rejected(env):
    client, Session, h, _ = env
    job = _create(client, h, employmentTypes=["Full-time", "Part-time"]).json()
    r = client.patch(f"/api/jobs/{job['id']}", json={"title": "Renamed role"}, headers=h)
    assert r.status_code == 200 and r.json()["employment_types"] == ["Full-time", "Part-time"]
    assert client.patch(f"/api/jobs/{job['id']}", json={"employmentTypes": ["Hybrid"]}, headers=h).status_code == 422
    assert _stored(Session, job["id"]) == "Full-time, Part-time"
