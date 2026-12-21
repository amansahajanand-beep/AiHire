"""Login / logout / session tracking for the Admin Panel, through the REAL login and logout routes (only the database is in-memory)."""

from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from jose import jwt
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401
from app import session_tracking
from app.auth import ALGORITHM, create_access_token, hash_password, settings
from app.database import Base, get_db
from app.models import User, UserSession
from app.server import app

PASSWORD = "Sessions@12345"
CHROME_WIN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
FIREFOX_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:121.0) Gecko/20100101 Firefox/121.0"


@pytest.fixture()
def env():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    db = Session()
    ids = {}
    for key, name, admin in (("admin", "Ada Admin", True), ("alice", "Alice Anders", False), ("bob", "Bob Brown", False)):
        u = User(client_id=f"CLI-{key.upper()}", name=name, email=f"{key}@example.com", hashed_password=hash_password(PASSWORD),
                 email_verified=True, is_super_admin=admin)
        db.add(u)
        db.commit()
        ids[key] = u.id
    db.close()

    def _db():
        s = Session()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _db
    session_tracking._last_touch.clear()
    yield TestClient(app), Session, ids
    app.dependency_overrides.clear()


def login(client, who, ua=CHROME_WIN, password=PASSWORD):
    return client.post("/api/auth/login", json={"email": f"{who}@example.com", "password": password}, headers={"User-Agent": ua})


def bearer(r):
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def sessions(Session, who=None, ids=None):
    db = Session()
    try:
        q = select(UserSession).order_by(UserSession.created_at)
        if who:
            q = q.where(UserSession.user_id == ids[who])
        return list(db.execute(q).scalars())
    finally:
        db.close()


def backdate(Session, sid, **fields):
    db = Session()
    row = db.get(UserSession, sid)
    for k, v in fields.items():
        setattr(row, k, v)
    db.commit()
    db.close()


def sid_of(r):
    return jwt.decode(r.json()["access_token"], settings.secret_key, algorithms=[ALGORITHM])["sid"]


# ── Recording logins ────────────────────────────────────────────────────────────────────────────

def test_login_creates_exactly_one_session(env):
    client, Session, ids = env
    r = login(client, "alice")
    assert r.status_code == 200
    rows = sessions(Session, "alice", ids)
    assert len(rows) == 1
    s = rows[0]
    assert s.id == sid_of(r) and s.ended_at is None and s.end_reason is None
    assert s.device == "Chrome on Windows"
    assert s.expires_at > s.created_at + timedelta(hours=23)  # the token's own expiry (24 h), a server fact
    assert abs((datetime.utcnow() - s.created_at).total_seconds()) < 30  # server clock


def test_requests_and_refreshes_do_not_add_rows(env):
    client, Session, ids = env
    h = bearer(login(client, "alice"))
    for _ in range(5):
        assert client.get("/api/auth/me", headers=h).status_code == 200
    assert len(sessions(Session, "alice", ids)) == 1


def test_wrong_password_or_unverified_login_records_nothing(env):
    client, Session, ids = env
    assert login(client, "alice", password="nope").status_code == 401
    db = Session()
    db.get(User, ids["bob"]).email_verified = False
    db.commit()
    db.close()
    assert login(client, "bob").status_code == 403
    assert sessions(Session) == []


def test_two_devices_are_two_independent_sessions(env):
    client, Session, ids = env
    a = login(client, "alice", CHROME_WIN)
    b = login(client, "alice", FIREFOX_MAC)
    assert sid_of(a) != sid_of(b)
    assert [s.device for s in sessions(Session, "alice", ids)] == ["Chrome on Windows", "Firefox on macOS"]
    assert client.post("/api/auth/logout", headers=bearer(a)).json()["recorded"] is True
    first, second = sessions(Session, "alice", ids)
    assert first.end_reason == "manual" and second.ended_at is None  # the other device is untouched


def test_device_label():
    assert session_tracking.device_label(CHROME_WIN) == "Chrome on Windows"
    assert session_tracking.device_label(FIREFOX_MAC) == "Firefox on macOS"
    assert session_tracking.device_label("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit Safari/604.1") == "Safari on iOS"
    assert session_tracking.device_label("curl/8.0") == "Unknown device"
    assert session_tracking.device_label(None) == "Unknown device"


# ── Logout ──────────────────────────────────────────────────────────────────────────────────────

def test_manual_logout_records_server_time_and_duration(env):
    client, Session, ids = env
    r = login(client, "alice")
    backdate(Session, sid_of(r), created_at=datetime.utcnow() - timedelta(minutes=90))
    out = client.post("/api/auth/logout", headers=bearer(r))
    assert out.status_code == 200 and out.json()["recorded"] is True
    s = sessions(Session, "alice", ids)[0]
    assert s.end_reason == "manual" and abs((datetime.utcnow() - s.ended_at).total_seconds()) < 30
    assert 89 * 60 <= (s.ended_at - s.created_at).total_seconds() <= 91 * 60


def test_logout_twice_keeps_the_first_time(env):
    client, Session, ids = env
    h = bearer(login(client, "alice"))
    assert client.post("/api/auth/logout", headers=h).json()["recorded"] is True
    first = sessions(Session, "alice", ids)[0].ended_at
    assert client.post("/api/auth/logout", headers=h).json()["recorded"] is False
    assert sessions(Session, "alice", ids)[0].ended_at == first


def test_logout_needs_a_login_token(env):
    client, _, _ = env
    assert client.post("/api/auth/logout").status_code == 401
    assert client.post("/api/auth/logout", headers={"Authorization": "Bearer junk"}).status_code == 401


def test_logout_does_not_invalidate_the_token_as_before(env):
    client, Session, ids = env
    h = bearer(login(client, "alice"))
    client.post("/api/auth/logout", headers=h)
    assert client.get("/api/auth/me", headers=h).status_code == 200  # behaviour is unchanged: stateless tokens stay valid until expiry
    s = sessions(Session, "alice", ids)[0]
    assert s.ended_at is not None  # ...and a reused token does not reopen the closed session


def test_a_token_cannot_end_someone_elses_session(env):
    client, Session, ids = env
    a = login(client, "alice")
    b = login(client, "bob")
    forged = create_access_token(ids["bob"], sid=sid_of(a))  # Bob's token carrying Alice's session id
    assert client.post("/api/auth/logout", headers={"Authorization": f"Bearer {forged}"}).json()["recorded"] is False
    assert sessions(Session, "alice", ids)[0].ended_at is None
    assert b.status_code == 200


# ── Old tokens, expiry ──────────────────────────────────────────────────────────────────────────

def test_token_without_sid_works_exactly_as_before(env):
    client, Session, ids = env
    old = {"Authorization": f"Bearer {create_access_token(ids['alice'])}"}
    assert client.get("/api/auth/me", headers=old).status_code == 200
    out = client.post("/api/auth/logout", headers=old)
    assert out.status_code == 200 and out.json()["recorded"] is False
    assert sessions(Session) == []  # nothing invented for a login that was never recorded


def test_an_expired_token_is_rejected_and_its_session_reads_expired(env):
    client, Session, ids = env
    r = login(client, "alice")
    sid = sid_of(r)
    gone = datetime.utcnow() - timedelta(hours=2)
    backdate(Session, sid, created_at=gone - timedelta(hours=24), last_seen_at=gone - timedelta(hours=5), expires_at=gone)
    expired_token = create_access_token(ids["alice"], sid=sid, expire=gone)
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired_token}"}).status_code == 401
    adm = bearer(login(client, "admin"))
    rows = client.get("/api/admin/sessions", params={"user_id": ids["alice"]}, headers=adm).json()["items"]
    assert [x["status"] for x in rows] == ["expired"]
    # No sign-out was detected, so no logout time or duration is invented: only the (real) moment the login expired is reported.
    assert rows[0]["logout_at"] is None and rows[0]["duration_seconds"] is None and rows[0]["ended_by"] == "expiry"
    assert rows[0]["expired_at"].startswith(gone.isoformat()[:19])
    # an expired session can no longer be "signed out"
    from app.session_tracking import end_manually
    db = Session()
    assert end_manually(db, sid, ids["alice"]) is False
    db.close()


def test_last_seen_is_throttled(env):
    client, Session, ids = env
    r = login(client, "alice")
    h, sid = bearer(r), sid_of(r)
    old = datetime.utcnow() - timedelta(hours=3)
    backdate(Session, sid, last_seen_at=old)
    client.get("/api/auth/me", headers=h)
    first = sessions(Session, "alice", ids)[0].last_seen_at
    assert first > old + timedelta(hours=2)  # refreshed from the server clock
    backdate(Session, sid, last_seen_at=old)
    client.get("/api/auth/me", headers=h)
    assert sessions(Session, "alice", ids)[0].last_seen_at == old  # a second request within the window writes nothing


# ── Admin endpoints ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.parametrize("url", ["/api/admin/sessions"])
def test_sessions_are_admin_only(env, url):
    client, _, _ = env
    assert client.get(url).status_code == 401
    assert client.get(url, headers=bearer(login(client, "alice"))).status_code == 403
    assert client.get(url, headers=bearer(login(client, "admin"))).status_code == 200
    assert client.get(url, headers=bearer(login(client, "admin"))).headers["cache-control"] == "no-store"


def _seed_history(Session, ids):
    """alice: completed (1 h) + expired + active; bob: completed (10 min). Exact times so the maths can be checked."""
    now = datetime.utcnow()
    db = Session()
    def add(who, created, ended=None, expires=None, device="Chrome on Windows", seen=None):
        db.add(UserSession(user_id=ids[who], created_at=created, last_seen_at=seen or ended or created, expires_at=expires or created + timedelta(hours=24),
                           ended_at=ended, end_reason="manual" if ended else None, device=device))
    add("alice", now - timedelta(days=4, hours=1), ended=now - timedelta(days=4))
    add("alice", now - timedelta(days=2, hours=25), expires=now - timedelta(days=2, hours=1), device="Firefox on macOS")
    add("alice", now - timedelta(minutes=30), seen=now - timedelta(minutes=2), device="Safari on iOS")
    add("bob", now - timedelta(days=1, minutes=10), ended=now - timedelta(days=1))
    db.commit()
    db.close()
    return now


def test_list_filters_search_sort_and_pagination(env):
    client, Session, ids = env
    adm = bearer(login(client, "admin"))
    _seed_history(Session, ids)

    def get(**p):
        r = client.get("/api/admin/sessions", params=p, headers=adm)
        assert r.status_code == 200, r.text
        return r.json()

    everything = get(page_size=100)
    assert everything["total"] == 5  # 4 seeded + the admin's own login
    logins = [i["login_at"] for i in everything["items"]]
    assert logins == sorted(logins, reverse=True)  # newest first
    assert [i["login_at"] for i in get(order="asc", page_size=100)["items"]] == sorted(logins)
    assert get(status="completed")["total"] == 2
    assert get(status="expired")["total"] == 1
    assert get(status="active")["total"] == 2  # alice's open one + the admin just now
    assert get(q="alice")["total"] == 3 and get(q="bob@exam")["total"] == 1 and get(q="zzz")["total"] == 0
    assert get(user_id=ids["bob"])["total"] == 1
    assert get(q="alice", status="completed")["total"] == 1
    # date range: UTC calendar days of the login, inclusive
    day = (datetime.utcnow() - timedelta(days=1, minutes=10)).date().isoformat()
    assert get(date_from=day, date_to=day)["total"] == 1
    assert get(date_from=(datetime.utcnow() - timedelta(days=2)).date().isoformat())["total"] == 3  # bob's, alice's open one, admin's
    # pagination covers every row exactly once
    seen = [i["ref"] for p in (1, 2, 3) for i in get(page=p, page_size=2)["items"]]
    assert len(seen) == 5 and len(set(seen)) == 5
    assert get(page=1, page_size=2)["pages"] == 3


def test_row_values_duration_and_status(env):
    client, Session, ids = env
    adm = bearer(login(client, "admin"))
    _seed_history(Session, ids)
    items = client.get("/api/admin/sessions", params={"user_id": ids["alice"], "page_size": 10}, headers=adm).json()["items"]
    by_status = {i["status"]: i for i in items}
    assert by_status["completed"]["duration_seconds"] == 3600 and by_status["completed"]["logout_at"] is not None
    assert by_status["expired"]["duration_seconds"] is None and by_status["expired"]["duration_is_live"] is False and by_status["expired"]["logout_at"] is None
    assert by_status["completed"]["ended_by"] == "manual" and by_status["active"]["presence"] == "active_now"  # last seen 2 minutes ago
    active = by_status["active"]
    assert active["logout_at"] is None and active["duration_is_live"] is True
    assert 29 * 60 <= active["duration_seconds"] <= 32 * 60
    assert active["device"] == "Safari on iOS" and active["name"] == "Alice Anders" and active["email"] == "alice@example.com"


def test_invalid_query_values_are_rejected(env):
    client, _, ids = env
    adm = bearer(login(client, "admin"))
    for params in ({"status": "gone"}, {"date_from": "yesterday"}, {"date_to": "2026-13-45"}, {"order": "up"}, {"page": 0}, {"page_size": 101}, {"q": "x" * 101}):
        assert client.get("/api/admin/sessions", params=params, headers=adm).status_code == 422, params


def test_search_escapes_wildcards(env):
    client, Session, ids = env
    adm = bearer(login(client, "admin"))
    _seed_history(Session, ids)
    assert client.get("/api/admin/sessions", params={"q": "%"}, headers=adm).json()["total"] == 0
    assert client.get("/api/admin/sessions", params={"q": "ali_e"}, headers=adm).json()["total"] == 0


def test_responses_never_carry_tokens_or_session_ids(env):
    client, Session, ids = env
    r = login(client, "alice")
    adm = bearer(login(client, "admin"))
    text = (client.get("/api/admin/sessions", headers=adm).text + client.get(f"/api/admin/users/{ids['alice']}", headers=adm).text
            + client.get("/api/admin/overview", headers=adm).text)
    assert sid_of(r) not in text and r.json()["access_token"] not in text
    for word in ("hashed_password", "access_token"):
        assert word not in text


def test_tracking_start_is_reported_and_empty_state_is_honest(env):
    client, Session, ids = env
    adm = bearer(login(client, "admin"))
    body = client.get("/api/admin/sessions", headers=adm).json()
    assert body["tracking_started_at"] is not None  # the earliest recorded login: nothing earlier is invented
    db = Session()
    db.query(UserSession).delete()
    db.commit()
    db.close()
    body = client.get("/api/admin/sessions", headers=adm).json()
    assert body["items"] == [] and body["total"] == 0 and body["tracking_started_at"] is None


def test_overview_session_cards(env):
    client, Session, ids = env
    adm = bearer(login(client, "admin"))
    _seed_history(Session, ids)
    s = client.get("/api/admin/overview", headers=adm).json()["sessions"]
    assert s["currently_active_users"] == 2  # alice (open session) and the admin
    assert s["today_utc"] == datetime.utcnow().date().isoformat()
    assert s["logins_today"] >= 2 and s["users_logged_in_today"] >= 2  # the admin's login and alice's 30-minute-old one
    assert s["completed_sessions"] == 2
    assert s["average_completed_duration_seconds"] == (3600 + 600) // 2  # completed sessions only: 60 min and 10 min
    assert s["recently_active"][0]["email"] in ("admin@example.com", "alice@example.com")
    assert len(s["recently_active"]) <= 5
    assert s["tracking_started_at"] is not None


def test_overview_average_is_none_without_completed_sessions(env):
    client, _, _ = env
    s = client.get("/api/admin/overview", headers=bearer(login(client, "admin"))).json()["sessions"]
    assert s["average_completed_duration_seconds"] is None and s["completed_sessions"] == 0


def test_user_detail_has_login_history(env):
    client, Session, ids = env
    adm = bearer(login(client, "admin"))
    _seed_history(Session, ids)
    d = client.get(f"/api/admin/users/{ids['alice']}", headers=adm).json()["login_history"]
    assert d["total"] == 3 and [i["status"] for i in d["items"]] == ["active", "expired", "completed"]
    assert d["tracking_started_at"] is not None
    other = client.get(f"/api/admin/users/{ids['bob']}", headers=adm).json()["login_history"]
    assert other["total"] == 1  # only that user's own logins


# ── The Sessions page is GLOBAL (every registered user), and a user's own history is only theirs ─────────

@pytest.fixture()
def world(env):
    """Admin + Alice (two simultaneous devices, one signed out), Bob (one active), Carol (one expired), and Mia, an invited member of
    Alice's workspace (one active session). Alice, Bob and Mia log in through the real route; Carol's expired login is written directly."""
    client, Session, ids = env
    db = Session()
    mia = User(client_id="CLI-MIA", name="Mia Member", email="mia@example.com", hashed_password=hash_password(PASSWORD), email_verified=True, owner_id=ids["alice"])
    carol = User(client_id="CLI-CAROL", name="Carol Cole", email="carol@example.com", hashed_password=hash_password(PASSWORD), email_verified=True)
    db.add_all([mia, carol])
    db.commit()
    ids["mia"], ids["carol"] = mia.id, carol.id
    gone = datetime.utcnow() - timedelta(hours=30)
    db.add(UserSession(user_id=carol.id, created_at=gone, last_seen_at=gone + timedelta(hours=2), expires_at=gone + timedelta(hours=24), device="Edge on Windows"))
    db.commit()
    db.close()

    admin_login = login(client, "admin")
    a_phone = login(client, "alice", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit Safari/604.1")  # two devices at the same time
    a_pc = login(client, "alice", CHROME_WIN)
    b = login(client, "bob", FIREFOX_MAC)
    m = login(client, "mia", CHROME_WIN)
    client.post("/api/auth/logout", headers=bearer(a_pc))  # Alice's PC signs out; her phone stays signed in
    return client, Session, ids, {"admin": admin_login, "alice_phone": a_phone, "alice_pc": a_pc, "bob": b, "mia": m}


def all_rows(client, headers, **p):
    p.setdefault("page_size", 100)
    r = client.get("/api/admin/sessions", params=p, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


def test_sessions_list_covers_every_user_not_just_the_admin(world):
    client, Session, ids, logins = world
    adm = bearer(logins["admin"])
    body = all_rows(client, adm)
    emails = {i["email"] for i in body["items"]}
    assert emails == {"admin@example.com", "alice@example.com", "bob@example.com", "mia@example.com", "carol@example.com"}
    assert any(i["email"] == "admin@example.com" for i in body["items"])  # the admin's own session is included...
    assert sum(1 for i in body["items"] if i["email"] != "admin@example.com") == 5  # ...but it is not the only one
    assert body["total"] == 6 == len(sessions(Session))  # the total equals every row in the table


def test_every_row_shows_its_own_owner(world):
    client, Session, ids, logins = world
    items = all_rows(client, bearer(logins["admin"]))["items"]
    by_user = {}
    for i in items:
        by_user.setdefault(i["email"], []).append(i)
        assert i["user_id"] == {"admin": ids["admin"], "alice": ids["alice"], "bob": ids["bob"], "mia": ids["mia"], "carol": ids["carol"]}[i["email"].split("@")[0]]
    assert {i["name"] for i in by_user["mia@example.com"]} == {"Mia Member"}  # a workspace member shows as the member, not Alice
    assert {i["name"] for i in by_user["alice@example.com"]} == {"Alice Anders"} and len(by_user["alice@example.com"]) == 2
    assert sorted(i["status"] for i in by_user["alice@example.com"]) == ["active", "completed"]  # two devices, independent outcomes
    assert [i["status"] for i in by_user["bob@example.com"]] == ["active"]
    assert [i["status"] for i in by_user["carol@example.com"]] == ["expired"]
    assert {i["device"] for i in by_user["alice@example.com"]} == {"Safari on iOS", "Chrome on Windows"}


def test_filters_search_sort_and_pages_work_across_all_users(world):
    client, Session, ids, logins = world
    adm = bearer(logins["admin"])
    assert all_rows(client, adm, status="active")["total"] == 4  # admin, alice's phone, bob, mia
    assert {i["email"] for i in all_rows(client, adm, status="active")["items"]} == {"admin@example.com", "alice@example.com", "bob@example.com", "mia@example.com"}
    assert {i["email"] for i in all_rows(client, adm, status="completed")["items"]} == {"alice@example.com"}
    assert {i["email"] for i in all_rows(client, adm, status="expired")["items"]} == {"carol@example.com"}
    assert {i["email"] for i in all_rows(client, adm, q="Carol")["items"]} == {"carol@example.com"}
    assert {i["email"] for i in all_rows(client, adm, q="mia@")["items"]} == {"mia@example.com"}
    assert all_rows(client, adm, q="example.com")["total"] == 6  # every user matches the shared domain
    assert {i["email"] for i in all_rows(client, adm, user_id=ids["bob"])["items"]} == {"bob@example.com"}
    today = datetime.utcnow().date().isoformat()
    assert all_rows(client, adm, date_from=today, date_to=today)["total"] >= 5  # today's logins of every user
    yesterday = (datetime.utcnow() - timedelta(days=1)).date().isoformat()
    only_old = all_rows(client, adm, date_from=yesterday, date_to=yesterday)
    assert all(i["email"] == "carol@example.com" for i in only_old["items"]) and only_old["total"] <= 1
    # sorting by login time, across every user
    newest = [i["login_at"] for i in all_rows(client, adm)["items"]]
    assert newest == sorted(newest, reverse=True) and all_rows(client, adm, order="asc")["items"][0]["email"] == "carol@example.com"
    # pagination: totals and page counts reflect everyone, and each page shows different people's rows
    p1, p2, p3 = (all_rows(client, adm, page=n, page_size=2) for n in (1, 2, 3))
    assert p1["total"] == p2["total"] == p3["total"] == 6 and p1["pages"] == 3
    refs = [i["ref"] for p in (p1, p2, p3) for i in p["items"]]
    assert len(refs) == 6 and len(set(refs)) == 6
    assert len({i["email"] for p in (p1, p2, p3) for i in p["items"]}) == 5


def test_authorization_on_the_global_list(world):
    client, Session, ids, logins = world
    assert client.get("/api/admin/sessions").status_code == 401
    assert client.get("/api/admin/sessions", headers=bearer(logins["alice_phone"])).status_code == 403  # a normal user
    assert client.get("/api/admin/sessions", headers=bearer(logins["bob"])).status_code == 403
    db = Session()
    db.get(User, ids["carol"]).is_super_admin = True  # an admin flag without a verified email is still refused
    db.get(User, ids["carol"]).email_verified = False
    db.commit()
    db.close()
    carol_token = {"Authorization": f"Bearer {create_access_token(ids['carol'])}"}
    assert client.get("/api/admin/sessions", headers=carol_token).status_code == 403
    assert client.get("/api/admin/sessions", headers=bearer(logins["admin"])).status_code == 200


def test_non_admin_endpoints_never_expose_other_peoples_sessions(world):
    client, Session, ids, logins = world
    h = bearer(logins["alice_phone"])
    others = ("bob@example.com", "carol@example.com", "mia@example.com", "admin@example.com", "Firefox on macOS", "Edge on Windows", "last_seen_at", "login_at")
    bodies = [client.get("/api/auth/me", headers=h).text, client.post("/api/auth/logout", headers=h).text, client.get("/api/auth/plan", headers=h).text,
              login(client, "alice").text]
    for text in bodies:
        for secret in others:
            assert secret not in text, secret
    for url in ("/api/admin/sessions", "/api/admin/overview", f"/api/admin/users/{ids['bob']}"):
        assert client.get(url, headers=h).status_code == 403


def test_login_history_is_only_that_users_even_with_simultaneous_sessions(world):
    client, Session, ids, logins = world
    adm = bearer(logins["admin"])
    detail = lambda who: client.get(f"/api/admin/users/{ids[who]}", headers=adm).json()["login_history"]  # noqa: E731
    alice, bob, mia, carol, admin = (detail(w) for w in ("alice", "bob", "mia", "carol", "admin"))
    assert alice["total"] == 2 and sorted(i["status"] for i in alice["items"]) == ["active", "completed"]
    assert {i["device"] for i in alice["items"]} == {"Safari on iOS", "Chrome on Windows"}
    assert (bob["total"], [i["status"] for i in bob["items"]], [i["device"] for i in bob["items"]]) == (1, ["active"], ["Firefox on macOS"])
    assert (mia["total"], [i["status"] for i in mia["items"]]) == (1, ["active"])  # Mia's own login, not Alice's two
    assert (carol["total"], [i["status"] for i in carol["items"]]) == (1, ["expired"])
    assert admin["total"] == 1
    mine = {x["ref"] for h in (alice, bob, mia, carol, admin) for x in h["items"]}
    assert len(mine) == 6  # six sessions in total, each listed under exactly one person
    # every user's history refs match that user's rows in the global list
    for who in ("alice", "bob", "mia", "carol", "admin"):
        global_refs = {i["ref"] for i in all_rows(client, adm, user_id=ids[who])["items"]}
        assert global_refs == {x["ref"] for x in detail(who)["items"]}


# ── Browser / OS, presence ("Active now" vs "Idle"), sorting, user activity ───────────────────────────────

def test_browser_and_os_are_stored_separately_and_unknown_is_labelled(env):
    client, Session, ids = env
    login(client, "alice", CHROME_WIN)
    login(client, "bob", FIREFOX_MAC)
    login(client, "alice", "curl/8.0")
    rows = {(s.browser, s.os) for s in sessions(Session)}
    assert rows == {("Chrome", "Windows"), ("Firefox", "macOS"), (None, None)}
    adm = bearer(login(client, "admin"))
    items = client.get("/api/admin/sessions", params={"page_size": 100}, headers=adm).json()["items"]
    assert {(i["browser"], i["os"]) for i in items} == {("Chrome", "Windows"), ("Firefox", "macOS"), ("Unknown", "Unknown")}


def test_presence_active_now_versus_idle(env):
    client, Session, ids = env
    now_login = login(client, "alice")
    idle_login = login(client, "bob")
    backdate(Session, sid_of(idle_login), last_seen_at=datetime.utcnow() - timedelta(minutes=40))  # token valid, but quiet for 40 minutes
    adm = bearer(login(client, "admin"))

    def listing(**p):
        return client.get("/api/admin/sessions", params={"page_size": 100, **p}, headers=adm).json()

    by_email = {i["email"]: i for i in listing()["items"]}
    assert by_email["alice@example.com"]["presence"] == "active_now" and by_email["bob@example.com"]["presence"] == "idle"
    assert by_email["bob@example.com"]["status"] == "active"  # the stored status is still Active; presence is a separate hint
    assert {i["email"] for i in listing(status="active_now")["items"]} == {"alice@example.com", "admin@example.com"}
    assert {i["email"] for i in listing(status="idle")["items"]} == {"bob@example.com"}
    assert listing(status="active")["total"] == 3
    # a signed-out or expired session never has a presence
    client.post("/api/auth/logout", headers=bearer(now_login))
    assert {i["email"]: i["presence"] for i in listing(status="completed")["items"]} == {"alice@example.com": None}
    ov = client.get("/api/admin/overview", headers=adm).json()["sessions"]
    assert (ov["active_now_minutes"], ov["active_now_users"], ov["currently_active_users"]) == (15, 1, 2)  # admin is active now; bob is only signed in
    assert {x["email"]: x["presence"] for x in ov["signed_in_sessions"]} == {"admin@example.com": "active_now", "bob@example.com": "idle"}


def test_closing_the_browser_is_never_a_logout(env):
    client, Session, ids = env
    r = login(client, "alice")
    backdate(Session, sid_of(r), last_seen_at=datetime.utcnow() - timedelta(hours=5))  # nothing heard for hours: tab closed, offline...
    s = sessions(Session, "alice", ids)[0]
    assert s.ended_at is None and s.end_reason is None  # ...which records nothing: only POST /logout does that
    adm = bearer(login(client, "admin"))
    row = client.get("/api/admin/sessions", params={"user_id": ids["alice"]}, headers=adm).json()["items"][0]
    assert row["status"] == "active" and row["presence"] == "idle" and row["logout_at"] is None


def test_sorting_by_login_activity_and_duration(world):
    client, Session, ids, logins = world
    adm = bearer(logins["admin"])
    rows = sessions(Session)
    bob = next(s for s in rows if s.user_id == ids["bob"])
    backdate(Session, bob.id, created_at=datetime.utcnow() - timedelta(hours=3), last_seen_at=datetime.utcnow() - timedelta(minutes=1))
    alice_pc = next(s for s in rows if s.user_id == ids["alice"] and s.ended_at is not None)
    backdate(Session, alice_pc.id, created_at=datetime.utcnow() - timedelta(hours=1, minutes=5), ended_at=datetime.utcnow() - timedelta(hours=1))  # 5 minutes

    def listing(**p):
        r = client.get("/api/admin/sessions", params={"page_size": 100, **p}, headers=adm)
        assert r.status_code == 200, r.text
        return r.json()["items"]

    login_order = [i["login_at"] for i in listing(sort="login")]
    assert login_order == sorted(login_order, reverse=True)
    act = [i["last_seen_at"] for i in listing(sort="activity")]
    assert act == sorted(act, reverse=True) and [i["last_seen_at"] for i in listing(sort="activity", order="asc")] == sorted(act)
    dur = listing(sort="duration")
    assert dur[0]["email"] == "bob@example.com"  # three hours so far: the longest
    known = [i["duration_seconds"] for i in dur if i["duration_seconds"] is not None]
    assert known == sorted(known, reverse=True)
    assert dur[-1]["status"] == "expired"  # unknown duration sorts as the shortest
    asc = listing(sort="duration", order="asc")
    assert asc[0]["status"] == "expired" and asc[-1]["email"] == "bob@example.com"
    # one page of a sorted list is still a slice of the same global ordering
    page2 = client.get("/api/admin/sessions", params={"sort": "duration", "page": 2, "page_size": 2}, headers=adm).json()["items"]
    assert [i["ref"] for i in page2] == [i["ref"] for i in dur[2:4]]


def test_overview_user_activity_numbers(world):
    client, Session, ids, logins = world
    adm = bearer(logins["admin"])
    s = client.get("/api/admin/overview", headers=adm).json()["sessions"]
    # users: admin, alice, bob, mia, carol. Carol only has the expired login from 30 hours ago, so she is not active today.
    assert client.get("/api/admin/overview", headers=adm).json()["total_users"] == 5
    assert s["users_active_today"] == 4 and s["users_logged_in_today"] == 4
    assert s["never_logged_in"] == 0 and s["currently_active_users"] == 4 and s["active_now_users"] == 4
    assert s["logins_today"] == 5  # admin, alice x2, bob, mia
    db = Session()
    db.add(User(client_id="CLI-NEVER", name="Nora Never", email="nora@example.com", hashed_password=hash_password(PASSWORD), email_verified=True))
    db.commit()
    db.close()
    assert client.get("/api/admin/overview", headers=adm).json()["sessions"]["never_logged_in"] == 1  # a registered user with no session row
    # Carol was last seen yesterday: a session last seen today counts as active today even if it started yesterday
    carol = next(x for x in sessions(Session) if x.user_id == ids["carol"])
    backdate(Session, carol.id, last_seen_at=datetime.utcnow())
    assert client.get("/api/admin/overview", headers=adm).json()["sessions"]["users_active_today"] == 5


def test_user_detail_activity_summary(world):
    client, Session, ids, logins = world
    adm = bearer(logins["admin"])
    lh = client.get(f"/api/admin/users/{ids['alice']}", headers=adm).json()["login_history"]
    assert (lh["total"], lh["active_sessions"], lh["active_now_minutes"]) == (2, 1, 15)
    assert lh["last_activity_at"] is not None
    items = {i["status"]: i for i in lh["items"]}
    assert items["completed"]["ended_by"] == "manual" and items["completed"]["logout_at"] is not None
    assert items["active"]["logout_at"] is None and items["active"]["browser"] in ("Safari", "Chrome")
    carol = client.get(f"/api/admin/users/{ids['carol']}", headers=adm).json()["login_history"]
    assert carol["items"][0]["logout_at"] is None and carol["items"][0]["ended_by"] == "expiry" and carol["active_sessions"] == 0


@pytest.mark.parametrize("url", ["/api/admin/sessions", "/api/admin/overview", "/api/admin/users/x"])
def test_every_session_and_activity_endpoint_is_admin_only(world, url):
    client, Session, ids, logins = world
    assert client.get(url).status_code == 401
    assert client.get(url, headers=bearer(logins["alice_phone"])).status_code == 403
    assert client.get(url, headers=bearer(logins["mia"])).status_code == 403
    db = Session()
    db.get(User, ids["bob"]).is_super_admin = True
    db.get(User, ids["bob"]).email_verified = False
    db.commit()
    db.close()
    assert client.get(url, headers=bearer(logins["bob"])).status_code == 403  # admin flag without a verified email


def test_nobody_can_modify_sessions_or_roles_through_the_api(world):
    client, Session, ids, logins = world
    for headers in (bearer(logins["admin"]), bearer(logins["alice_phone"])):
        for method in ("post", "put", "patch", "delete"):
            for url in ("/api/admin/sessions", f"/api/admin/users/{ids['alice']}"):
                assert getattr(client, method)(url, headers=headers).status_code in (404, 405), (method, url)
    me = client.patch("/api/auth/me", json={"name": "Alice Anders", "is_super_admin": True}, headers=bearer(logins["alice_phone"]))
    assert me.status_code == 200 and me.json()["is_super_admin"] is False
    db = Session()
    assert db.get(User, ids["alice"]).is_super_admin is False
    db.close()
