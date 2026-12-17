"""Workspace invitations: an owner invites by email, the invitee accepts through the emailed link, and then works on the
owner's jobs under the owner's plan. In-memory database, stubbed login (X-Test-User header), email sending captured."""

from datetime import datetime, timedelta

import pytest
from fastapi import Depends, Header
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401
from app.auth import hash_password
from app.database import Base, get_db
from app.deps import get_current_user
from app.models import Job, User, WorkspaceInvite
from app.routers import workspace as workspace_router
from app.server import app


@pytest.fixture()
def env(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)

    db = Session()
    owner = User(client_id="CLI-OWNER", name="Owner One", email="owner@example.com", hashed_password="x", email_verified=True, plan="Enterprise", company="Acme Hiring")
    free_owner = User(client_id="CLI-FREE", name="Free Owner", email="free@example.com", hashed_password="x", email_verified=True, plan="Free")
    other = User(client_id="CLI-OTHER", name="Other Co", email="other@example.com", hashed_password="x", email_verified=True, plan="Enterprise")
    db.add_all([owner, free_owner, other])
    db.commit()
    db.add(Job(job_code="JOB-AAA111", user_id=owner.id, client_id=owner.client_id, title="Owner Job"))
    db.add(Job(job_code="JOB-BBB222", user_id=other.id, client_id=other.client_id, title="Other Job"))
    db.commit()
    ids = {"owner": owner.id, "free": free_owner.id, "other": other.id}
    db.close()

    sent = []
    monkeypatch.setattr(workspace_router, "send_invite_email", lambda to, who, ws, role, url, days, existing=False: sent.append((to, url, existing)) or True)

    def _db():
        s = Session()
        try:
            yield s
        finally:
            s.close()

    def _current_user(x_test_user: str = Header(), db=Depends(get_db)):
        return db.get(User, ids.get(x_test_user, x_test_user))

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_current_user] = _current_user
    yield TestClient(app), Session, ids, sent
    app.dependency_overrides.clear()


def H(who):
    return {"X-Test-User": who}


def token_of(url):
    return url.split("token=")[1]


def invite_and_accept(client, sent, email="new@example.com", role="Member", password="secret123"):
    r = client.post("/api/workspace/invites", json={"email": email, "role": role}, headers=H("owner"))
    assert r.status_code == 201, r.text
    token = token_of(sent[-1][1])
    return token, client.post("/api/workspace/invites/accept", json={"token": token, "name": "New Person", "password": password})


def test_invite_is_emailed_and_listed_as_pending(env):
    client, _, _, sent = env
    r = client.post("/api/workspace/invites", json={"email": "New@Example.com", "role": "Member"}, headers=H("owner"))
    assert r.status_code == 201
    assert r.json()["email_sent"] is True
    assert r.json()["accept_url"] == sent[0][1]  # the admin also gets the link, to share by hand if the email is slow or in Spam
    assert sent[0][0] == "new@example.com" and "/accept-invite?token=" in sent[0][1]
    data = client.get("/api/workspace/members", headers=H("owner")).json()
    assert [i["email"] for i in data["invites"]] == ["new@example.com"]
    assert data["seats_max"] == 5 and data["seats_used"] == 2 and data["workspace"] == "Acme Hiring"
    assert "token" not in str(data)


def test_email_failure_returns_link_to_the_admin(env, monkeypatch):
    client, _, _, _ = env
    monkeypatch.setattr(workspace_router, "send_invite_email", lambda *a, **k: False)
    r = client.post("/api/workspace/invites", json={"email": "x@example.com"}, headers=H("owner"))
    assert r.status_code == 201 and r.json()["email_sent"] is False and "/accept-invite?token=" in r.json()["accept_url"]


def test_cannot_invite_your_own_email(env):
    client, *_ = env
    r = client.post("/api/workspace/invites", json={"email": "owner@example.com"}, headers=H("owner"))
    assert r.status_code == 400 and "your own email" in r.json()["detail"]


def test_bad_role_and_bad_email_rejected(env):
    client, *_ = env
    assert client.post("/api/workspace/invites", json={"email": "x@example.com", "role": "Owner"}, headers=H("owner")).status_code == 422
    assert client.post("/api/workspace/invites", json={"email": "not-an-email"}, headers=H("owner")).status_code == 422


def test_plan_seat_limit_is_enforced(env):
    client, _, _, _ = env
    r = client.post("/api/workspace/invites", json={"email": "x@example.com"}, headers=H("free"))
    assert r.status_code == 403 and "allows 1 user" in r.json()["detail"]


def test_reinviting_the_same_email_replaces_the_link_without_using_a_seat(env):
    client, _, _, sent = env
    for _ in range(2):
        assert client.post("/api/workspace/invites", json={"email": "new@example.com"}, headers=H("owner")).status_code == 201
    assert len(client.get("/api/workspace/members", headers=H("owner")).json()["invites"]) == 1
    old, new = token_of(sent[0][1]), token_of(sent[1][1])
    assert client.get("/api/workspace/invites/preview", params={"token": old}).status_code == 400
    assert client.get("/api/workspace/invites/preview", params={"token": new}).status_code == 200


def test_accept_creates_a_member_in_the_owners_workspace(env):
    client, Session, ids, sent = env
    token, r = invite_and_accept(client, sent)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["access_token"] and body["user"]["email"] == "new@example.com"
    assert body["user"]["role"] == "Member" and body["user"]["is_workspace_member"] is True
    assert body["user"]["plan"] == "Enterprise"  # the owner's plan
    assert "password" not in str(body)
    db = Session()
    m = db.query(User).filter(User.email == "new@example.com").one()
    assert m.owner_id == ids["owner"] and m.email_verified is True and m.hashed_password != "secret123"
    db.close()
    members = client.get("/api/workspace/members", headers=H("owner")).json()
    assert [x["email"] for x in members["members"]] == ["owner@example.com", "new@example.com"] and members["invites"] == []


def test_member_sees_owners_jobs_but_not_another_workspaces(env):
    client, Session, ids, sent = env
    invite_and_accept(client, sent)
    db = Session()
    member_id = db.query(User).filter(User.email == "new@example.com").one().id
    db.close()
    titles = [j["title"] for j in client.get("/api/jobs", headers=H(member_id)).json()]
    assert titles == ["Owner Job"]
    assert [j["title"] for j in client.get("/api/jobs", headers=H("other")).json()] == ["Other Job"]


def test_invitation_link_is_single_use(env):
    client, _, _, sent = env
    token, r = invite_and_accept(client, sent)
    assert r.status_code == 200
    again = client.post("/api/workspace/invites/accept", json={"token": token, "name": "X", "password": "secret123"})
    assert again.status_code == 400 and "already been used" in again.json()["detail"]


def test_invalid_expired_and_cancelled_links_are_rejected(env):
    client, Session, _, sent = env
    assert client.get("/api/workspace/invites/preview", params={"token": "x" * 30}).status_code == 400
    client.post("/api/workspace/invites", json={"email": "a@example.com"}, headers=H("owner"))
    tok = token_of(sent[-1][1])
    db = Session()
    inv = db.query(WorkspaceInvite).one()
    inv.expires_at = datetime.utcnow() - timedelta(minutes=1)
    db.commit()
    db.close()
    r = client.post("/api/workspace/invites/accept", json={"token": tok, "name": "A", "password": "secret123"})
    assert r.status_code == 400 and "expired" in r.json()["detail"]

    client.post("/api/workspace/invites", json={"email": "b@example.com"}, headers=H("owner"))
    tok2 = token_of(sent[-1][1])
    inv_id = client.get("/api/workspace/members", headers=H("owner")).json()["invites"][0]["id"]
    assert client.delete(f"/api/workspace/invites/{inv_id}", headers=H("owner")).status_code == 200
    r = client.post("/api/workspace/invites/accept", json={"token": tok2, "name": "B", "password": "secret123"})
    assert r.status_code == 400 and "cancelled" in r.json()["detail"]


def test_short_password_rejected_on_accept(env):
    client, _, _, sent = env
    client.post("/api/workspace/invites", json={"email": "a@example.com"}, headers=H("owner"))
    r = client.post("/api/workspace/invites/accept", json={"token": token_of(sent[-1][1]), "name": "A", "password": "123"})
    assert r.status_code == 422


def test_member_cannot_manage_users_but_an_invited_admin_can(env):
    client, Session, _, sent = env
    invite_and_accept(client, sent, email="m@example.com", role="Member")
    invite_and_accept(client, sent, email="a@example.com", role="Admin")
    db = Session()
    ids = {u.email: u.id for u in db.query(User).filter(User.owner_id.isnot(None)).all()}
    db.close()
    assert client.post("/api/workspace/invites", json={"email": "z@example.com"}, headers=H(ids["m@example.com"])).status_code == 403
    assert client.delete(f"/api/workspace/members/{ids['a@example.com']}", headers=H(ids["m@example.com"])).status_code == 403
    assert client.get("/api/workspace/members", headers=H(ids["m@example.com"])).json()["can_manage"] is False
    assert client.post("/api/workspace/invites", json={"email": "z@example.com"}, headers=H(ids["a@example.com"])).status_code == 201


def test_remove_member_and_owner_is_protected(env):
    client, Session, ids, sent = env
    invite_and_accept(client, sent)
    db = Session()
    member_id = db.query(User).filter(User.email == "new@example.com").one().id
    db.close()
    assert client.delete(f"/api/workspace/members/{ids['owner']}", headers=H("owner")).status_code == 400
    assert client.delete(f"/api/workspace/members/{ids['other']}", headers=H("owner")).status_code == 404  # another workspace
    assert client.delete(f"/api/workspace/members/{member_id}", headers=H("owner")).status_code == 200
    assert len(client.get("/api/workspace/members", headers=H("owner")).json()["members"]) == 1
    # the owner's data is untouched
    assert [j["title"] for j in client.get("/api/jobs", headers=H("owner")).json()] == ["Owner Job"]


def test_workspace_endpoints_need_login(env):
    client, *_ = env
    app.dependency_overrides.pop(get_current_user)
    assert client.get("/api/workspace/members").status_code == 401
    assert client.post("/api/workspace/invites", json={"email": "x@example.com"}).status_code == 401


# ---- people who already have a HireScop account -------------------------------------------------


def add_user(Session, email, password="mypassword1", **kw):
    db = Session()
    u = User(client_id=f"CLI-{email[:4].upper()}", name="Existing Person", email=email, hashed_password=hash_password(password), email_verified=True, **kw)
    db.add(u)
    db.commit()
    db.add(Job(job_code=f"JOB-{email[:3].upper()}001", user_id=u.id, client_id=u.client_id, title="Their Own Job"))
    db.commit()
    uid = u.id
    db.close()
    return uid


def test_existing_account_can_be_invited_and_flagged_in_the_link(env):
    client, Session, _, sent = env
    add_user(Session, "kapil@example.com")
    r = client.post("/api/workspace/invites", json={"email": "Kapil@Example.com"}, headers=H("owner"))
    assert r.status_code == 201 and sent[-1][2] is True  # the email wording says "sign in", not "create account"
    prev = client.get("/api/workspace/invites/preview", params={"token": token_of(sent[-1][1])}).json()
    assert prev["existing_account"] is True and prev["email"] == "kapil@example.com"


def test_existing_account_joins_with_its_password_and_keeps_its_own_data(env):
    client, Session, ids, sent = env
    uid = add_user(Session, "kapil@example.com")
    client.post("/api/workspace/invites", json={"email": "kapil@example.com", "role": "Admin"}, headers=H("owner"))
    token = token_of(sent[-1][1])
    bad = client.post("/api/workspace/invites/accept", json={"token": token, "password": "wrong-password"})
    assert bad.status_code == 401
    ok = client.post("/api/workspace/invites/accept", json={"token": token, "password": "mypassword1"})
    assert ok.status_code == 200, ok.text
    body = ok.json()
    assert body["user"]["id"] == uid and body["user"]["is_workspace_member"] is True and body["user"]["role"] == "Admin"
    assert body["user"]["plan"] == "Enterprise" and "password" not in str(body)
    # while a member they work on the owner's jobs, not their own
    assert [j["title"] for j in client.get("/api/jobs", headers=H(uid)).json()] == ["Owner Job"]
    # one account, not two
    db = Session()
    assert db.query(User).filter(User.email == "kapil@example.com").count() == 1
    db.close()
    # the link can't be reused
    assert client.post("/api/workspace/invites/accept", json={"token": token, "password": "mypassword1"}).status_code == 400


def test_removing_a_joined_account_gives_back_its_own_workspace(env):
    client, Session, ids, sent = env
    uid = add_user(Session, "kapil@example.com")
    client.post("/api/workspace/invites", json={"email": "kapil@example.com"}, headers=H("owner"))
    client.post("/api/workspace/invites/accept", json={"token": token_of(sent[-1][1]), "password": "mypassword1"})
    assert client.delete(f"/api/workspace/members/{uid}", headers=H("owner")).status_code == 200
    db = Session()
    u = db.get(User, uid)
    assert u is not None and u.owner_id is None  # the account is still there
    db.close()
    assert [j["title"] for j in client.get("/api/jobs", headers=H(uid)).json()] == ["Their Own Job"]


def test_existing_account_that_cannot_join_is_refused(env):
    client, Session, ids, sent = env
    # already a member elsewhere
    add_user(Session, "busy@example.com", owner_id=ids["other"])
    r = client.post("/api/workspace/invites", json={"email": "busy@example.com"}, headers=H("owner"))
    assert r.status_code == 400 and "another workspace" in r.json()["detail"]
    # already runs a team of their own
    lead = add_user(Session, "lead@example.com")
    add_user(Session, "teammate@example.com", owner_id=lead)
    r = client.post("/api/workspace/invites", json={"email": "lead@example.com"}, headers=H("owner"))
    assert r.status_code == 400 and "own team" in r.json()["detail"]
    # already in this workspace
    invite_and_accept(client, sent, email="mine@example.com")
    r = client.post("/api/workspace/invites", json={"email": "mine@example.com"}, headers=H("owner"))
    assert r.status_code == 400 and "already in your workspace" in r.json()["detail"]


def test_new_person_still_needs_a_name(env):
    client, _, _, sent = env
    client.post("/api/workspace/invites", json={"email": "fresh@example.com"}, headers=H("owner"))
    r = client.post("/api/workspace/invites/accept", json={"token": token_of(sent[-1][1]), "password": "secret123"})
    assert r.status_code == 400 and "full name" in r.json()["detail"]
