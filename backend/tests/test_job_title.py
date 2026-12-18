"""Creating a job needs a usable title, and the error names the field (it used to be a bare
"String should have at least 2 characters" that did not say which input was wrong). AI and indexing are not involved."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401
from app.auth import create_access_token, hash_password
from app.database import Base, get_db
from app.models import Job, User
from app.routers import jobs as jobs_router
from app.server import app

REQUIRED = "Job title is required."
TOO_SHORT = "Job title must be at least 2 characters."
LONG_DESCRIPTION = "We are hiring a Full Stack Developer to build and own product features end to end, with React and Node.js."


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
    u = User(client_id="CLI-JT", name="T", email="jt@x.com", hashed_password=hash_password("Passw0rd!x"), plan="Growth", email_verified=True)
    db.add(u)
    db.commit()
    headers = {"Authorization": f"Bearer {create_access_token(u.id)}"}
    yield TestClient(app), Session, headers
    app.dependency_overrides.clear()


def _post(client, headers, title, **extra):
    return client.post("/api/jobs", json={"title": title, "description": LONG_DESCRIPTION, **extra}, headers=headers)


def _count(Session):
    db = Session()
    try:
        return db.query(Job).count()
    finally:
        db.close()


@pytest.mark.parametrize("title, message", [("", REQUIRED), ("   ", REQUIRED), ("\t\n", REQUIRED), ("A", TOO_SHORT), (" A ", TOO_SHORT)])
def test_unusable_titles_are_refused_with_a_message_that_names_the_field(env, title, message):
    client, Session, headers = env
    r = _post(client, headers, title)
    assert r.status_code == 422, r.text
    detail = r.json()["detail"]
    assert [d["loc"] for d in detail] == [["body", "title"]]
    assert detail[0]["msg"] == message  # plain text, no "Value error, " prefix
    assert _count(Session) == 0  # nothing is created


def test_a_long_valid_description_does_not_save_a_job_without_a_title(env):
    client, Session, headers = env
    r = client.post("/api/jobs", json={"description": LONG_DESCRIPTION}, headers=headers)  # title missing altogether
    assert r.status_code == 422
    assert _count(Session) == 0


@pytest.mark.parametrize("title", ["Hi", "Full Stack Developer", "QA", "José García", "李小龍"])
def test_valid_titles_are_accepted(env, title):
    client, Session, headers = env
    r = _post(client, headers, title)
    assert r.status_code in (200, 201), r.text
    assert r.json()["title"] == title
    assert _count(Session) == 1


def test_the_title_is_saved_without_surrounding_spaces(env):
    client, _, headers = env
    r = _post(client, headers, "   Senior Accountant   ")
    assert r.status_code in (200, 201), r.text
    assert r.json()["title"] == "Senior Accountant"


def test_a_255_character_title_is_fine_and_256_is_not(env):
    client, _, headers = env
    assert _post(client, headers, "T" * 255).status_code in (200, 201)
    assert _post(client, headers, "T" * 256).status_code == 422


def test_other_job_rules_still_apply(env):
    client, _, headers = env
    assert _post(client, headers, "Valid Title", employmentTypes=["Not-a-type"]).status_code == 422
    assert client.post("/api/jobs", json={"title": "Valid Title"}).status_code in (401, 403)  # no login
