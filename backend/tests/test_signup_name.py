"""Sign-up refuses invalid full names on the API itself (the form checks too, but is not the only guard), and stores the
trimmed name. SMTP is MOCKED (no real mail is sent)."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import emailer, models, names  # noqa: F401
from app.database import Base, get_db
from app.models import User
from app.server import app

MESSAGE = "Please enter a valid full name using letters, spaces, hyphens, or apostrophes."

VALID = [
    "John Smith", "Rahul Sharma", "Mary-Jane Watson", "O'Connor", "O’Connor", "José García", "Anne Marie",
    "Müller", "Zoë", "Åsa Öberg", "李小龍", "राहुल शर्मा", "Jean-Luc Picard", "Al",
]
INVALID = [
    "John@Smith", "Rahul#123", "@@@", "123456", "John!", "<script>alert(1)</script>", "", " ", "      ",
    "John Smith 3rd", "John$", "50%", "Ann*", "a<b", "John  Smith", "Mary--Jane", "-John", "John-", "'John", "John'",
    "John - Smith", "J", "John\tSmith", "John\nSmith", "John Smith", "_John", "Jo_hn", "́John",
]


class FakeSMTP:
    def __init__(self, *a, **k):
        pass

    def starttls(self):
        pass

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def login(self, *a):
        pass

    def send_message(self, msg):
        return {}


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
    s = emailer.get_settings()
    monkeypatch.setattr(s, "smtp_host", "smtp.gmail.com")
    monkeypatch.setattr(s, "smtp_user", "x@gmail.com")
    monkeypatch.setattr(s, "smtp_password", "app-password")
    monkeypatch.setattr(s, "smtp_from_email", "HireScop <x@gmail.com>")
    monkeypatch.setattr(emailer.smtplib, "SMTP", FakeSMTP)
    yield TestClient(app), Session
    app.dependency_overrides.clear()


def body(name, email="new.user@example.com"):
    return {"name": name, "email": email, "password": "Str0ng-pass", "confirmPassword": "Str0ng-pass",
            "company": "Acme", "city": "Surat", "country": "India"}


# ── the rule itself ───────────────────────────────────────────────────────────
@pytest.mark.parametrize("name", VALID)
def test_check_accepts_real_names(name):
    assert names.check(name) is None


@pytest.mark.parametrize("name", INVALID)
def test_check_refuses_bad_names(name):
    assert names.check(name) == MESSAGE


def test_check_refuses_none():
    assert names.check(None) == MESSAGE


def test_surrounding_spaces_are_trimmed_not_refused():
    assert names.check("  John Smith  ") is None
    assert names.normalise("  John Smith  ") == "John Smith"


# ── through the real sign-up endpoint ─────────────────────────────────────────
@pytest.mark.parametrize("name", INVALID)
def test_register_rejects_invalid_name_and_creates_nothing(env, name):
    client, Session = env
    r = client.post("/api/auth/register", json=body(name))
    assert r.status_code == 422, r.text
    messages = [e["msg"] for e in r.json()["detail"]]
    assert any(m == MESSAGE or "required" in m.lower() or "at most" in m.lower() for m in messages), messages
    db = Session()
    assert db.query(User).count() == 0
    db.close()


@pytest.mark.parametrize("name", VALID)
def test_register_accepts_valid_names(env, name):
    client, Session = env
    r = client.post("/api/auth/register", json=body(name))
    assert r.status_code in (200, 201), r.text
    db = Session()
    assert db.query(User).one().name == name
    db.close()


def test_register_stores_the_trimmed_name(env):
    client, Session = env
    r = client.post("/api/auth/register", json=body("  Mary-Jane Watson  "))
    assert r.status_code in (200, 201), r.text
    db = Session()
    assert db.query(User).one().name == "Mary-Jane Watson"
    db.close()


def test_register_missing_name_is_rejected(env):
    client, Session = env
    payload = body("x")
    del payload["name"]
    assert client.post("/api/auth/register", json=payload).status_code == 422


def test_invalid_name_message_is_the_plain_text_the_form_shows(env):
    client, _ = env
    detail = client.post("/api/auth/register", json=body("John@Smith")).json()["detail"]
    assert detail[0]["msg"] == MESSAGE  # no "Value error, " prefix


def test_too_long_name_is_rejected(env):
    client, _ = env
    assert client.post("/api/auth/register", json=body("A" * 121)).status_code == 422


def test_other_signup_checks_still_apply(env):
    client, _ = env
    bad = body("John Smith")
    bad["confirmPassword"] = "different"
    assert client.post("/api/auth/register", json=bad).status_code == 422
    bad = body("John Smith")
    bad["password"] = bad["confirmPassword"] = "      "
    assert client.post("/api/auth/register", json=bad).status_code == 422
    bad = body("John Smith", email="not-an-email")
    assert client.post("/api/auth/register", json=bad).status_code == 422


def test_signup_stores_the_phone_number_and_refuses_a_bad_one(env):
    client, db = env[0], env[1]
    body = {"name": "Phone Tester", "email": "phone@example.com", "password": "secret123", "phone": "+91123"}
    assert client.post("/api/auth/register", json=body).status_code == 400
    assert client.post("/api/auth/register", json={**body, "phone": "+919876543210"}).status_code == 201
    assert db().query(User).filter(User.email == "phone@example.com").one().phone == "+919876543210"
