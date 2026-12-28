"""Profile phone numbers accept legacy Indian values and 10-digit international E.164 values."""

import pytest
from fastapi import Depends
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401
from app.database import Base, get_db
from app.deps import get_current_user
from app.models import User
from app.server import app

MESSAGE = "Phone number must be exactly 10 digits with a supported country code"


@pytest.fixture()
def env():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)

    db = Session()
    user = User(client_id="c1", name="Asha Rao", email="asha@example.com", hashed_password="x", email_verified=True)
    db.add(user)
    db.commit()
    user_id = user.id
    db.close()

    def _db():
        s = Session()
        try:
            yield s
        finally:
            s.close()

    def _current_user(db=Depends(get_db)):
        # same request session as the route, so the route can refresh the user
        return db.get(User, user_id)

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_current_user] = _current_user
    yield TestClient(app), Session, user_id
    app.dependency_overrides.clear()


def stored_phone(Session, user_id):
    db = Session()
    phone = db.get(User, user_id).phone
    db.close()
    return phone


def test_ten_digits_is_saved(env):
    client, Session, uid = env
    r = client.patch("/api/auth/me", json={"phone": "9876543210"})
    assert r.status_code == 200
    assert r.json()["phone"] == "9876543210"
    assert stored_phone(Session, uid) == "9876543210"


@pytest.mark.parametrize("phone", ["+919876543210", "+14155552671", "+447911123456"])
def test_valid_international_phone_is_saved_with_country_code(env, phone):
    client, Session, uid = env
    r = client.patch("/api/auth/me", json={"phone": phone})
    assert r.status_code == 200
    assert r.json()["phone"] == phone
    assert stored_phone(Session, uid) == phone


@pytest.mark.parametrize(
    "bad",
    [
        "987654321", "98765432101", "+91987654321", "+9198765432100", "+1415555267", "+999123456789",
        "98765 43210", "98765-43210", "abcdefghij", "987654321a", "١٢٣٤٥٦٧٨٩٠",
    ],
)
def test_invalid_phone_or_unsupported_country_code_is_rejected(env, bad):
    client, Session, uid = env
    r = client.patch("/api/auth/me", json={"phone": bad})
    assert r.status_code == 422
    assert r.json()["detail"] == MESSAGE
    assert stored_phone(Session, uid) is None


def test_clearing_the_phone_still_works(env):
    client, Session, uid = env
    assert client.patch("/api/auth/me", json={"phone": "9876543210"}).status_code == 200
    r = client.patch("/api/auth/me", json={"phone": ""})
    assert r.status_code == 200
    assert stored_phone(Session, uid) is None


def test_a_rejected_phone_keeps_the_old_one(env):
    client, Session, uid = env
    client.patch("/api/auth/me", json={"phone": "9876543210"})
    assert client.patch("/api/auth/me", json={"phone": "12345"}).status_code == 422
    assert stored_phone(Session, uid) == "9876543210"


def stored_company(Session, user_id):
    db = Session()
    company = db.get(User, user_id).company
    db.close()
    return company


def test_company_is_saved_and_trimmed(env):
    client, Session, uid = env
    r = client.patch("/api/auth/me", json={"company": "  Acme Hiring Pvt Ltd  "})
    assert r.status_code == 200
    assert r.json()["company"] == "Acme Hiring Pvt Ltd"
    assert stored_company(Session, uid) == "Acme Hiring Pvt Ltd"


def test_company_can_be_cleared_and_leaves_other_fields_alone(env):
    client, Session, uid = env
    client.patch("/api/auth/me", json={"company": "Acme", "phone": "9876543210"})
    r = client.patch("/api/auth/me", json={"company": "   "})
    assert r.status_code == 200
    assert stored_company(Session, uid) is None
    assert stored_phone(Session, uid) == "9876543210"  # not sent, so untouched


def test_company_too_long_is_rejected(env):
    client, Session, uid = env
    assert client.patch("/api/auth/me", json={"company": "x" * 256}).status_code == 422
    assert stored_company(Session, uid) is None


def test_saving_only_a_phone_does_not_touch_company(env):
    client, Session, uid = env
    client.patch("/api/auth/me", json={"company": "Acme"})
    assert client.patch("/api/auth/me", json={"phone": "9876543210"}).status_code == 200
    assert stored_company(Session, uid) == "Acme"
