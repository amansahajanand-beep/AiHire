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


def test_resend_says_so_when_smtp_is_not_configured(env, monkeypatch):
    """No SMTP at all is server-wide, so it is reported (503) instead of a false "a link has been sent"; the answer is the
    same for every address, so it still reveals nothing about which emails exist."""
    client, _ = env
    monkeypatch.setattr(emailer.get_settings(), "smtp_host", "")
    for email in ("asha@example.com", "nobody@example.com"):
        r = client.post("/api/auth/resend-verification", json={"email": email})
        assert r.status_code == 503
        assert "not configured" in r.json()["detail"]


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


def test_production_refuses_to_email_a_localhost_link(env, monkeypatch):
    """A live server whose FRONTEND_URL still says localhost would email links that can never open: nothing is sent, and the
    sign-up answer says so instead of claiming the email went out."""
    c, Session = env
    s = emailer.get_settings()
    monkeypatch.setattr(s, "app_env", "production")
    monkeypatch.setattr(s, "frontend_url", "http://localhost:5173")
    r = c.post("/api/auth/register", json=REG)
    assert r.status_code == 201 and r.json()["email_sent"] is False
    assert "could not be sent" in r.json()["message"] and not SENT
    # A real public address works as before.
    monkeypatch.setattr(s, "frontend_url", "https://hirescop.com")
    monkeypatch.setattr(s, "email_verification_resend_seconds", 0)
    assert c.post("/api/auth/resend-verification", json={"email": "asha@example.com"}).status_code == 200
    assert len(SENT) == 1 and "https://hirescop.com/verify-email?token=" in SENT[0].get_body(("plain",)).get_content()


def test_resend_reports_failure_instead_of_claiming_it_was_sent(env, monkeypatch):
    c, _ = env
    c.post("/api/auth/register", json=REG)
    monkeypatch.setattr(emailer.get_settings(), "email_verification_resend_seconds", 0)
    sent_before = len(SENT)
    FAIL["on"] = True
    r = c.post("/api/auth/resend-verification", json={"email": "asha@example.com"})
    assert r.status_code == 503 and "couldn't send" in r.json()["detail"] and len(SENT) == sent_before
    # An unknown address still gets the neutral answer, so nothing else changes.
    assert c.post("/api/auth/resend-verification", json={"email": "nobody@example.com"}).status_code == 200
    FAIL["on"] = False
    assert c.post("/api/auth/resend-verification", json={"email": "asha@example.com"}).status_code == 200
    assert len(SENT) == sent_before + 1


def _mail_base():
    """Site address the last emailed verification link opens on."""
    return SENT[-1].get_body(("plain",)).get_content().split("/verify-email?token=")[0].split()[-1]


def test_link_follows_a_trusted_origin_only(env, monkeypatch):
    """The emailed link opens on the address the person signed up from when that address is trusted, never on a forged one."""
    c, _ = env
    s = emailer.get_settings()
    monkeypatch.setattr(s, "frontend_url", "http://localhost:5173")
    monkeypatch.setattr(s, "app_env", "development")
    monkeypatch.setattr(s, "email_verification_resend_seconds", 0)

    def base_for(origin, email):
        headers = {"Origin": origin} if origin else {}
        assert c.post("/api/auth/register", json={**REG, "email": email}, headers=headers).status_code == 201
        return _mail_base()

    assert base_for(None, "a1@example.com") == "http://localhost:5173"  # no Origin: FRONTEND_URL
    assert base_for("https://calm-owl-1234.trycloudflare.com", "a2@example.com") == "https://calm-owl-1234.trycloudflare.com"
    assert base_for("https://evil.example.org", "a3@example.com") == "http://localhost:5173"
    assert base_for("https://evil.example.org/path?x=1", "a4@example.com") == "http://localhost:5173"
    assert base_for("http://127.0.0.1:5173", "a5@example.com") == "http://127.0.0.1:5173"  # listed in CORS_ORIGINS
    # In production a tunnel address is not trusted: the configured public address is used.
    monkeypatch.setattr(s, "app_env", "production")
    monkeypatch.setattr(s, "frontend_url", "https://hirescop.com")
    assert base_for("https://calm-owl-1234.trycloudflare.com", "a6@example.com") == "https://hirescop.com"
    # Resend follows the same rule.
    r = c.post("/api/auth/resend-verification", json={"email": "a6@example.com"}, headers={"Origin": "https://evil.example.org"})
    assert r.status_code == 200 and _mail_base() == "https://hirescop.com"
