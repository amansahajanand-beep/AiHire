"""The "forgot password" email carries the HireScop name, and its link really sets a new password.
SMTP is MOCKED (no real mail is sent)."""

import re

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import emailer, models  # noqa: F401
from app.auth import hash_password, verify_password
from app.database import Base, get_db
from app.models import User
from app.server import app

SENT = []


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
    monkeypatch.setattr(s, "smtp_host", "smtp.example.com")
    monkeypatch.setattr(s, "smtp_port", 587)
    monkeypatch.setattr(s, "smtp_from", "HireScop <sender@example.com>")
    monkeypatch.setattr(emailer.smtplib, "SMTP", FakeSMTP)
    db = Session()
    db.add(User(client_id="HS-1", name="Asha Rao", email="asha@example.com", hashed_password=hash_password("old-password"), email_verified=True))
    db.commit()
    db.close()
    SENT.clear()
    yield TestClient(app), Session
    app.dependency_overrides.clear()


def test_reset_email_says_hirescop_and_its_link_works(env):
    c, Session = env
    assert c.post("/api/auth/forgot-password", json={"email": "asha@example.com"}).status_code == 200
    assert len(SENT) == 1
    msg, body = SENT[0], SENT[0].get_content()
    assert msg["Subject"] == "Reset your HireScop password"
    assert msg["From"] == "HireScop <sender@example.com>"
    assert "reset your HireScop password" in body
    assert "hireai" not in (msg.as_string() + body).lower()

    token = re.search(r"/reset-password\?token=(\S+)", body).group(1)
    r = c.post("/api/auth/reset-password", json={"token": token, "password": "new-password", "confirmPassword": "new-password"})
    assert r.status_code == 200
    db = Session()
    assert verify_password("new-password", db.query(User).one().hashed_password)
    db.close()


def test_unknown_address_gets_the_same_answer_and_no_email(env):
    c, _ = env
    known = c.post("/api/auth/forgot-password", json={"email": "asha@example.com"}).json()
    SENT.clear()
    assert c.post("/api/auth/forgot-password", json={"email": "nobody@example.com"}).json() == known
    assert SENT == []
