"""Automation Solutions ON/OFF choices are saved per user in the database and survive reloads."""

import threading

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401
from app.auth import create_access_token, hash_password
from app.database import Base, get_db
from app.models import AutomationSetting, User
from app.server import app


@pytest.fixture()
def env():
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
    yield TestClient(app), Session
    app.dependency_overrides.clear()


def _user(Session, n):
    db = Session()
    u = User(client_id=f"AUT-{n}", name="T", email=f"aut{n}@x.com", hashed_password=hash_password("Passw0rd!x"), plan="Starter", email_verified=True)
    db.add(u)
    db.commit()
    return u.id, {"Authorization": f"Bearer {create_access_token(u.id)}"}


def _rows(Session, user_id):
    db = Session()
    return {r.agent_id: r.enabled for r in db.execute(select(AutomationSetting).where(AutomationSetting.user_id == user_id)).scalars()}


def test_nothing_saved_yet_returns_empty(env):
    client, Session = env
    _, h = _user(Session, 1)
    assert client.get("/api/automation/agents", headers=h).json() == {"agents": {}}


def test_on_then_off_is_saved_and_read_back(env):
    client, Session = env
    uid, h = _user(Session, 1)
    assert client.put("/api/automation/agents/3", json={"enabled": True}, headers=h).json() == {"agentId": "3", "enabled": True}
    assert client.get("/api/automation/agents", headers=h).json()["agents"] == {"3": True}
    assert _rows(Session, uid) == {"3": True}  # the database row itself, not just the API answer
    client.put("/api/automation/agents/3", json={"enabled": False}, headers=h)
    assert client.get("/api/automation/agents", headers=h).json()["agents"] == {"3": False}
    assert _rows(Session, uid) == {"3": False}


def test_several_agents_persist_together(env):
    client, Session = env
    uid, h = _user(Session, 1)
    for a, on in [("1", False), ("3", True), ("4", True), ("5", False)]:
        assert client.put(f"/api/automation/agents/{a}", json={"enabled": on}, headers=h).status_code == 200
    assert client.get("/api/automation/agents", headers=h).json()["agents"] == {"1": False, "3": True, "4": True, "5": False}
    assert len(_rows(Session, uid)) == 4  # one row per agent, never duplicated


def test_users_are_independent(env):
    client, Session = env
    a_id, a = _user(Session, 1)
    b_id, b = _user(Session, 2)
    client.put("/api/automation/agents/3", json={"enabled": True}, headers=a)
    client.put("/api/automation/agents/3", json={"enabled": False}, headers=b)
    assert client.get("/api/automation/agents", headers=a).json()["agents"] == {"3": True}
    assert client.get("/api/automation/agents", headers=b).json()["agents"] == {"3": False}
    assert _rows(Session, a_id) == {"3": True} and _rows(Session, b_id) == {"3": False}


def test_requires_login(env):
    client, _ = env
    assert client.get("/api/automation/agents").status_code == 401
    assert client.put("/api/automation/agents/3", json={"enabled": True}).status_code == 401


def test_unknown_and_coming_soon_agents_rejected(env):
    client, Session = env
    uid, h = _user(Session, 1)
    for bad in ["6", "99", "abc"]:
        assert client.put(f"/api/automation/agents/{bad}", json={"enabled": True}, headers=h).status_code == 404
    assert client.put("/api/automation/agents/3", json={"enabled": "maybe"}, headers=h).status_code == 422
    assert client.put("/api/automation/agents/3", json={}, headers=h).status_code == 422
    assert _rows(Session, uid) == {}


def test_repeated_and_concurrent_saves_keep_one_row(tmp_path):
    # A real file database with one connection per request (the shared in-memory test connection cannot be used from threads).
    engine = create_engine(f"sqlite:///{tmp_path / 'auto.db'}", connect_args={"check_same_thread": False, "timeout": 30})
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)

    def _db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _db
    try:
        client = TestClient(app)
        uid, h = _user(Session, 1)
        codes = []

        def hit(on):
            codes.append(client.put("/api/automation/agents/2", json={"enabled": on}, headers=h).status_code)

        ts = [threading.Thread(target=hit, args=(i % 2 == 0,)) for i in range(8)]
        [t.start() for t in ts]
        [t.join() for t in ts]
        assert set(codes) <= {200, 409}
        assert codes.count(200) >= 1
        assert len(_rows(Session, uid)) == 1  # the unique (user, agent) row is never duplicated
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
