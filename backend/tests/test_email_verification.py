"""Email verification flow. SMTP is MOCKED here (no real mail is sent); the SMTP server's acceptance is simulated."""

from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import emailer, models  # noqa: F401
from app.database import Base, get_db
from app.models import User
from app.server import app

SENT = []
FAIL = {"on": False}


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
        if FAIL["on"]:
            raise OSError("smtp down")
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
    FAIL["on"] = False
    yield TestClient(app), Session
    app.dependency_overrides.clear()


REG = {"name": "Asha Rao", "email": "Asha@Example.com", "password": "Passw0rd!x", "confirmPassword": "Passw0rd!x",
       "company": "Acme", "city": "Pune", "country": "India"}
LOGIN = {"email": "asha@example.com", "password": "Passw0rd!x"}


def token_from_mail():
    body = SENT[-1].get_body(("plain",)).get_content()
    return body.split("token=")[1].split()[0]


def test_register_unverified_sends_mail_and_blocks_login(env):
    c, Session = env
    r = c.post("/api/auth/register", json=REG)
    assert r.status_code == 201
    data = r.json()
    assert data["email_sent"] is True and "access_token" not in data
    assert len(SENT) == 1 and SENT[0]["To"] == "asha@example.com"
    html = SENT[0].get_body(("html",)).get_content()
    assert "Verify Email Address" in html and "Asha Rao" in html and "24 hours" in html
    db = Session()
    u = db.query(User).one()
    assert u.email_verified is False and len(u.email_verification_token_hash) == 64
    assert token_from_mail() not in (u.email_verification_token_hash or "")
    assert 23.9 < (u.email_verification_expires_at - datetime.utcnow()).total_seconds() / 3600 <= 24
    r = c.post("/api/auth/login", json=LOGIN)
    assert r.status_code == 403 and "verify your email address before logging in" in r.text
    assert c.post("/api/auth/login", json={**LOGIN, "password": "wrong"}).status_code == 401


def test_smtp_failure_reports_email_not_sent(env):
    c, _ = env
    FAIL["on"] = True
    assert c.post("/api/auth/register", json=REG).json()["email_sent"] is False


def test_verify_then_login_and_reuse_rejected(env):
    c, _ = env
    c.post("/api/auth/register", json=REG)
    t = token_from_mail()
    r = c.post("/api/auth/verify-email", json={"token": t})
    assert r.status_code == 200 and r.json()["message"] == "Email verified successfully. You can now log in."
    assert c.post("/api/auth/login", json=LOGIN).status_code == 200
    r = c.post("/api/auth/verify-email", json={"token": t})
    assert r.status_code == 400 and "already been used" in r.text


def test_invalid_and_expired_tokens(env):
    c, Session = env
    assert c.post("/api/auth/verify-email", json={"token": "x" * 40}).status_code == 400
    c.post("/api/auth/register", json=REG)
    t = token_from_mail()
    db = Session()
    db.execute(text("UPDATE users SET email_verification_expires_at = :d"), {"d": datetime.utcnow() - timedelta(minutes=1)})
    db.commit()
    r = c.post("/api/auth/verify-email", json={"token": t})
    assert r.status_code == 400 and "expired" in r.text
    assert c.post("/api/auth/login", json=LOGIN).status_code == 403


def test_resend_cooldown_rotation_and_generic_answer(env):
    c, Session = env
    c.post("/api/auth/register", json=REG)
    old = token_from_mail()
    a = c.post("/api/auth/resend-verification", json={"email": "asha@example.com"})
    assert len(SENT) == 1  # inside the cooldown: no second mail
    db = Session()
    db.execute(text("UPDATE users SET email_verification_sent_at = :d"), {"d": datetime.utcnow() - timedelta(minutes=5)})
    db.commit()
    b = c.post("/api/auth/resend-verification", json={"email": "asha@example.com"})
    assert len(SENT) == 2 and token_from_mail() != old
    assert c.post("/api/auth/verify-email", json={"token": old}).status_code == 400  # rotated out
    assert c.post("/api/auth/verify-email", json={"token": token_from_mail()}).status_code == 200
    unknown = c.post("/api/auth/resend-verification", json={"email": "nobody@example.com"})
    assert a.json() == b.json() == unknown.json() and len(SENT) == 2


def test_existing_accounts_stay_verified_after_migration(tmp_path, monkeypatch):
    from app import server

    eng = create_engine(f"sqlite:///{tmp_path/'old.db'}")
    with eng.begin() as conn:
        conn.execute(text("CREATE TABLE users (id VARCHAR PRIMARY KEY, email VARCHAR)"))
        conn.execute(text("INSERT INTO users VALUES ('1','old@example.com')"))
    monkeypatch.setattr(server, "get_engine", lambda: eng)
    server._ensure_user_verification_columns()
    server._ensure_user_verification_columns()  # idempotent
    with eng.begin() as conn:
        assert conn.execute(text("SELECT email_verified FROM users")).scalar() in (1, True)
