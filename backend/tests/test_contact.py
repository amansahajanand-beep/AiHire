"""Contact form endpoint. SMTP is MOCKED here (no real mail is sent); the SMTP server's acceptance/failure is simulated."""

import pytest
from fastapi.testclient import TestClient

from app import emailer
from app.config import get_settings
from app.routers import contact as contact_router
from app.server import app

SENT = []
MODE = {"fail": False, "refuse": False}
GOOD = {"name": "Priya Sharma", "email": "priya@example.com", "subject": "Demo request", "message": "I would like a demo of HireScop."}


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
        if MODE["fail"]:
            raise OSError("smtp down")
        if MODE["refuse"]:
            return {"inbox@example.com": (550, b"refused")}
        SENT.append(msg)
        return {}


@pytest.fixture()
def client(monkeypatch):
    SENT.clear()
    MODE.update(fail=False, refuse=False)
    contact_router._hits.clear()
    monkeypatch.setattr(emailer.smtplib, "SMTP", FakeSMTP)
    monkeypatch.setattr(emailer.smtplib, "SMTP_SSL", FakeSMTP)
    s = get_settings()
    monkeypatch.setattr(s, "smtp_host", "smtp.example.com")
    monkeypatch.setattr(s, "smtp_user", "sender@example.com")
    monkeypatch.setattr(s, "smtp_password", "x")
    monkeypatch.setattr(s, "smtp_from_email", "HireScop <sender@example.com>")
    monkeypatch.setattr(s, "contact_to_email", "inbox@example.com")
    return TestClient(app)


def test_valid_message_is_emailed_with_reply_to(client):
    r = client.post("/api/contact", json=GOOD)
    assert r.status_code == 200 and r.json() == {"sent": True}
    assert len(SENT) == 1
    m = SENT[0]
    assert m["To"] == "inbox@example.com"
    assert m["Reply-To"] == "priya@example.com"
    assert "priya@example.com" not in m["From"]  # the visitor is never the sender
    body = m.get_content()
    for part in ("Priya Sharma", "priya@example.com", "Demo request", "I would like a demo of HireScop."):
        assert part in body
    assert "Demo request" in m["Subject"]


@pytest.mark.parametrize("bad", [
    {**GOOD, "name": ""}, {**GOOD, "name": "A"}, {**GOOD, "email": "not-an-email"}, {**GOOD, "email": ""},
    {**GOOD, "subject": ""}, {**GOOD, "message": ""}, {**GOOD, "message": "short"}, {**GOOD, "message": "x" * 2001},
    {k: v for k, v in GOOD.items() if k != "email"},
])
def test_invalid_or_missing_fields_are_rejected_and_nothing_is_sent(client, bad):
    assert client.post("/api/contact", json=bad).status_code == 422
    assert SENT == []


def test_smtp_failure_returns_an_error_not_success(client):
    MODE["fail"] = True
    r = client.post("/api/contact", json=GOOD)
    assert r.status_code == 502 and "try again" in r.json()["detail"].lower()
    assert SENT == []


def test_refused_recipient_is_not_reported_as_sent(client):
    MODE["refuse"] = True
    assert client.post("/api/contact", json=GOOD).status_code == 502


def test_not_configured_returns_503_and_sends_nothing(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "contact_to_email", "")
    assert client.post("/api/contact", json=GOOD).status_code == 503
    monkeypatch.setattr(get_settings(), "contact_to_email", "inbox@example.com")
    monkeypatch.setattr(get_settings(), "smtp_host", "")
    assert client.post("/api/contact", json=GOOD).status_code == 503
    assert SENT == []


def test_honeypot_is_dropped_silently(client):
    r = client.post("/api/contact", json={**GOOD, "website": "http://spam.example"})
    assert r.status_code == 200 and SENT == []


def test_rate_limit_blocks_the_sixth_message(client):
    codes = [client.post("/api/contact", json=GOOD).status_code for _ in range(6)]
    assert codes == [200] * 5 + [429]
    assert len(SENT) == 5


def test_header_injection_in_subject_and_name_is_neutralised(client):
    r = client.post("/api/contact", json={**GOOD, "name": "Eve\nBcc: victim@example.com", "subject": "Hi\r\nBcc: victim@example.com"})
    assert r.status_code == 200
    m = SENT[0]
    assert m["Bcc"] is None
    assert "\n" not in m["Subject"] and "\r" not in m["Subject"]
