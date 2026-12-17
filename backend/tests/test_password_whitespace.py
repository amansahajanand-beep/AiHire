"""Registration refuses a password made only of whitespace, on the API itself (the form checks too, but is not the only guard).
SMTP is MOCKED (no real mail is sent). The password is never trimmed: what the user typed is what gets hashed."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import emailer, models  # noqa: F401
from app.database import Base, get_db
from app.models import User
from app.server import app

SENT = []
MESSAGE = "Password cannot contain only spaces."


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
        SENT.append(msg)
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
    SENT.clear()
    yield TestClient(app), Session
    app.dependency_overrides.clear()


def reg(password, confirm=None):
    return {"name": "Asha Rao", "email": "asha@example.com", "password": password,
            "confirmPassword": password if confirm is None else confirm, "company": "Acme", "city": "Pune", "country": "India"}


def messages(resp):
    return [d.get("msg") for d in resp.json()["detail"]]


def users(Session):
    db = Session()
    n = db.query(User).count()
    db.close()
    return n


@pytest.mark.parametrize("password", [
    " " * 6,                    # the reported case: six spaces
    " " * 20,                   # many spaces
    "\t" * 6,                   # tabs
    "\n" * 6,                   # newlines
    " \t\n \r\n ",              # a mix
    " " * 6,               # non-breaking spaces
    "　" * 6,               # ideographic spaces
    " " * 5,                    # shorter than the minimum as well
    " ",
])
def test_whitespace_only_password_is_rejected_and_no_account_is_made(env, password):
    c, Session = env
    r = c.post("/api/auth/register", json=reg(password))
    assert r.status_code == 422
    assert users(Session) == 0 and SENT == []     # no account, no verification mail
    if len(password) >= 6:
        assert MESSAGE in messages(r)             # the clear message, with no "Value error," prefix


def test_empty_password_keeps_the_existing_length_message(env):
    c, Session = env
    r = c.post("/api/auth/register", json=reg(""))
    assert r.status_code == 422 and users(Session) == 0
    assert any("at least 6 characters" in m for m in messages(r)) and MESSAGE not in messages(r)


def test_ordinary_password_is_accepted(env):
    c, Session = env
    r = c.post("/api/auth/register", json=reg("Passw0rd!x"))
    assert r.status_code == 201 and users(Session) == 1


def test_spaces_inside_a_real_password_are_kept_exactly_as_typed(env):
    c, Session = env
    typed = "  my pass 1  "                       # leading, inner and trailing spaces
    assert c.post("/api/auth/register", json=reg(typed)).status_code == 201
    db = Session()
    u = db.query(User).one()
    u.email_verified = True
    db.commit()
    db.close()
    assert c.post("/api/auth/login", json={"email": "asha@example.com", "password": typed}).status_code == 200
    assert c.post("/api/auth/login", json={"email": "asha@example.com", "password": typed.strip()}).status_code == 401  # not trimmed


def test_a_confirmation_mismatch_is_still_caught(env):
    c, Session = env
    r = c.post("/api/auth/register", json=reg("Passw0rd!x", confirm="Different1!"))
    assert r.status_code == 422 and users(Session) == 0
    assert any("Passwords do not match" in m for m in messages(r))


def test_snake_case_confirm_field_is_still_checked_too(env):
    c, Session = env
    body = reg("Passw0rd!x")
    body.pop("confirmPassword")
    body["confirm_password"] = "nope-nope"
    r = c.post("/api/auth/register", json=body)
    assert r.status_code == 422 and users(Session) == 0
