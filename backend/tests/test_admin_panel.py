"""Admin Panel API: who can open it, and that what it reports is the real data.

Runs the REAL login chain: requests carry a genuine access token (create_access_token) and nothing about authentication is stubbed;
only the database is swapped for an in-memory SQLite one.
"""

from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401
from app.auth import create_access_token
from app.database import Base, get_db
from app.models import Candidate, Invoice, Job, User
from app.routers import auth as auth_router
from app.server import app

NOW = datetime.utcnow()


def _user(db, key, name, email, plan="Free", status="Active", verified=True, admin=False, owner=None, company=None, created=None):
    u = User(
        client_id=f"CLI-{key}", name=name, email=email, hashed_password="not-a-real-hash", email_verified=verified, plan=plan,
        plan_status=status, is_super_admin=admin, owner_id=owner.id if owner else None, role="Member" if owner else "Admin",
        company=company, avatar="data:image/png;base64,AAAA", created_at=created or NOW,
    )
    db.add(u)
    db.commit()
    return u


def _invoice(db, user, number, plan, months, start, advanced=False, status="Paid"):
    db.add(Invoice(
        user_id=user.id, number=number, plan_id=plan.lower(), plan_name=plan, months=months, advanced=advanced, subtotal=0, add_on=0,
        total=0, status=status, period_start=start, period_end=start + timedelta(days=28 * months if months else 30), bill_to={},
    ))
    db.commit()


@pytest.fixture()
def env():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    db = Session()

    admin = _user(db, "ADMIN", "Ada Admin", "ada@example.com", admin=True)
    plain = _user(db, "PLAIN", "Pat Plain", "pat@example.com")
    unverified_admin = _user(db, "UADM", "Una Admin", "una@example.com", admin=True, verified=False)

    free = _user(db, "FREE", "Fred Free", "fred@example.com", company="Acme Free", created=NOW - timedelta(days=10))
    legacy = _user(db, "PRO", "Lena Legacy", "lena@example.com", plan="Pro", created=NOW - timedelta(days=9))
    starter = _user(db, "STAR", "Sam Starter", "sam@example.com", plan="Starter", created=NOW - timedelta(days=8))
    _invoice(db, starter, "HS-T-1", "Starter", 3, NOW - timedelta(days=5))
    member = _user(db, "MEM", "Mia Member", "mia@example.com", plan="Free", owner=starter, created=NOW - timedelta(days=7))
    growth = _user(db, "GROW", "Gus Growth", "gus@example.com", plan="Growth", created=NOW - timedelta(days=6))
    _invoice(db, growth, "HS-T-2", "Growth", 1, NOW - timedelta(days=60))  # a one-month plan that ended weeks ago
    cancelled = _user(db, "CANC", "Cy Cancelled", "cy@example.com", plan="Growth", status="Cancelled", created=NOW - timedelta(days=5))
    enterprise = _user(db, "ENT", "Eve Enterprise", "eve@example.com", plan="Enterprise", created=NOW - timedelta(days=4))
    odd = _user(db, "ODD", "100% Real_Name", "odd@example.com", created=NOW - timedelta(days=3))
    unver = _user(db, "UNV", "Una Unverified", "unv@example.com", verified=False, created=NOW - timedelta(days=2))

    job = Job(job_code="JOB-ADM001", user_id=starter.id, client_id=starter.client_id, title="Engineer")
    db.add(job)
    db.commit()
    db.add(Candidate(user_id=starter.id, client_id=starter.client_id, job_id=job.id, name="C One", screening_status="completed", screened_on=NOW))
    db.commit()

    ids = {k: v.id for k, v in dict(admin=admin, plain=plain, unverified_admin=unverified_admin, free=free, legacy=legacy, starter=starter,
                                    member=member, growth=growth, cancelled=cancelled, enterprise=enterprise, odd=odd, unver=unver).items()}
    db.close()

    def _db():
        s = Session()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _db
    yield TestClient(app), Session, ids
    app.dependency_overrides.clear()


def H(ids, who):
    return {"Authorization": f"Bearer {create_access_token(ids[who])}"}


ADMIN_URLS = ["/api/admin/overview", "/api/admin/users", "/api/admin/users/anything"]


# ── Access control ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.parametrize("url", ADMIN_URLS)
def test_no_login_is_401(env, url):
    client, _, _ = env
    assert client.get(url).status_code == 401


@pytest.mark.parametrize("url", ADMIN_URLS)
def test_garbage_token_is_401(env, url):
    client, _, _ = env
    assert client.get(url, headers={"Authorization": "Bearer not-a-token"}).status_code == 401


@pytest.mark.parametrize("url", ADMIN_URLS)
def test_regular_user_is_403(env, url):
    client, _, ids = env
    assert client.get(url, headers=H(ids, "plain")).status_code == 403


@pytest.mark.parametrize("url", ADMIN_URLS)
def test_unverified_admin_is_403(env, url):
    client, _, ids = env
    assert client.get(url, headers=H(ids, "unverified_admin")).status_code == 403


def test_admin_is_allowed(env):
    client, _, ids = env
    assert client.get("/api/admin/overview", headers=H(ids, "admin")).status_code == 200


def test_revoking_admin_takes_effect_on_the_next_request(env):
    client, Session, ids = env
    h = H(ids, "admin")
    assert client.get("/api/admin/users", headers=h).status_code == 200
    db = Session()
    db.get(User, ids["admin"]).is_super_admin = False
    db.commit()
    db.close()
    assert client.get("/api/admin/users", headers=h).status_code == 403  # same token, now refused


def test_admin_routes_are_read_only(env):
    client, _, ids = env
    h = H(ids, "admin")
    for method in ("post", "put", "patch", "delete"):
        assert getattr(client, method)("/api/admin/users", headers=h).status_code == 405


def test_sign_up_cannot_create_an_admin(env, monkeypatch):
    client, Session, _ = env
    monkeypatch.setattr(auth_router, "send_verification_email", lambda *a, **k: True)
    r = client.post("/api/auth/register", json={
        "name": "Mallory Mal", "email": "mallory@example.com", "password": "secret123", "confirmPassword": "secret123",
        "is_super_admin": True, "isSuperAdmin": True, "role": "Admin",
    })
    assert r.status_code == 201, r.text
    db = Session()
    assert db.query(User).filter(User.email == "mallory@example.com").one().is_super_admin is False
    db.close()


def test_profile_update_cannot_grant_admin(env):
    client, Session, ids = env
    r = client.patch("/api/auth/me", json={"name": "Pat Plain", "is_super_admin": True}, headers=H(ids, "plain"))
    assert r.status_code == 200
    assert r.json()["is_super_admin"] is False
    db = Session()
    assert db.get(User, ids["plain"]).is_super_admin is False
    db.close()
    assert client.get("/api/admin/overview", headers=H(ids, "plain")).status_code == 403


def test_me_tells_an_admin_their_own_flag(env):
    client, _, ids = env
    assert client.get("/api/auth/me", headers=H(ids, "admin")).json()["is_super_admin"] is True
    assert client.get("/api/auth/me", headers=H(ids, "plain")).json()["is_super_admin"] is False


# ── Overview numbers ────────────────────────────────────────────────────────────────────────────

def test_overview_counts_match_the_data(env):
    client, _, ids = env
    o = client.get("/api/admin/overview", headers=H(ids, "admin")).json()
    # 15 rows: ada, pat, una(admin), fred, lena(Pro), sam, mia(member), gus, cy, eve, odd, unv ... see fixture
    assert o["total_users"] == 12
    # Free: ada, pat, una, fred, lena (legacy Pro), odd, unv; the member (mia) follows her owner (Starter).
    assert o["by_plan"] == {"free": 7, "starter": 2, "growth": 2, "enterprise": 1}
    assert sum(o["by_plan"].values()) == o["total_users"]
    # Paid and in force: sam + mia (member, via Starter), eve (Enterprise, no end date). Gus's period ended; Cy is cancelled.
    assert o["active_subscriptions"] == 3
    assert (o["cancelled"], o["expired"], o["other_inactive"]) == (1, 1, 0)  # Cy is Cancelled; Gus's period has ended
    assert "cancelled_or_expired" not in o
    assert o["unverified_accounts"] == 2
    assert o["workspace_members"] == 1


def test_registrations_last_30_days(env):
    client, _, ids = env
    series = client.get("/api/admin/overview", headers=H(ids, "admin")).json()["registrations_last_30_days"]
    assert len(series) == 30 and series[-1]["date"] == NOW.date().isoformat()
    assert [d["date"] for d in series] == sorted(d["date"] for d in series)
    by_date = {d["date"]: d["count"] for d in series}
    assert sum(by_date.values()) == 12  # everyone in the fixture signed up within the last 30 days
    assert by_date[NOW.date().isoformat()] == 3  # ada, pat, una are created "now"
    assert by_date[(NOW - timedelta(days=10)).date().isoformat()] == 1  # fred


def test_other_non_active_status_is_its_own_count(env):
    client, Session, ids = env
    db = Session()
    db.get(User, ids["enterprise"]).plan_status = "Suspended"
    db.commit()
    db.close()
    o = client.get("/api/admin/overview", headers=H(ids, "admin")).json()
    assert (o["cancelled"], o["expired"], o["other_inactive"], o["active_subscriptions"]) == (1, 1, 1, 2)
    assert emails(users(client, ids, status="inactive")) == {"eve@example.com"}
    assert "eve@example.com" not in emails(users(client, ids, status="cancelled")) | emails(users(client, ids, status="expired"))


def test_overview_has_no_revenue(env):
    client, _, ids = env
    text = client.get("/api/admin/overview", headers=H(ids, "admin")).text.lower()
    assert "revenue" not in text and "amount" not in text


# ── User list ───────────────────────────────────────────────────────────────────────────────────

def users(client, ids, **params):
    r = client.get("/api/admin/users", params=params, headers=H(ids, "admin"))
    assert r.status_code == 200, r.text
    return r.json()


def emails(body):
    return {i["email"] for i in body["items"]}


def test_plan_filters(env):
    client, _, ids = env
    assert emails(users(client, ids, plan="starter")) == {"sam@example.com", "mia@example.com"}  # the member follows the owner
    assert emails(users(client, ids, plan="growth")) == {"gus@example.com", "cy@example.com"}
    assert emails(users(client, ids, plan="enterprise")) == {"eve@example.com"}
    assert "lena@example.com" in emails(users(client, ids, plan="free"))  # legacy "Pro" behaves as Free
    assert users(client, ids, plan="free")["total"] == 7


def test_paid_filter_is_every_paid_plan(env):
    client, _, ids = env
    assert emails(users(client, ids, plan="paid")) == {
        "sam@example.com", "mia@example.com", "gus@example.com", "cy@example.com", "eve@example.com",
    }
    assert emails(users(client, ids, plan="paid", status="expired")) == {"gus@example.com"}
    assert emails(users(client, ids, plan="paid", status="cancelled")) == {"cy@example.com"}


def test_status_filters(env):
    client, _, ids = env
    assert emails(users(client, ids, status="active")) == {"sam@example.com", "mia@example.com", "eve@example.com"}
    assert emails(users(client, ids, status="cancelled")) == {"cy@example.com"}
    assert emails(users(client, ids, status="expired")) == {"gus@example.com"}
    assert users(client, ids, status="inactive")["total"] == 0  # nobody has some other non-Active status


def test_account_filter(env):
    client, _, ids = env
    assert emails(users(client, ids, account="unverified")) == {"una@example.com", "unv@example.com"}
    assert users(client, ids, account="verified")["total"] == 10


def test_account_type_filter(env):
    client, _, ids = env
    assert emails(users(client, ids, account_type="member")) == {"mia@example.com"}
    assert users(client, ids, account_type="owner")["total"] == 11
    assert users(client, ids, account_type="member")["total"] == client.get("/api/admin/overview", headers=H(ids, "admin")).json()["workspace_members"]
    assert emails(users(client, ids, account_type="member", plan="starter")) == {"mia@example.com"}  # combines with the other filters
    assert users(client, ids, account_type="member", plan="free")["total"] == 0
    assert client.get("/api/admin/users", params={"account_type": "x"}, headers=H(ids, "admin")).status_code == 422


def test_search_name_email_company_and_client_id(env):
    client, _, ids = env
    assert emails(users(client, ids, q="fred")) == {"fred@example.com"}
    assert emails(users(client, ids, q="SAM@EXAMPLE")) == {"sam@example.com"}
    assert emails(users(client, ids, q="acme free")) == {"fred@example.com"}
    assert emails(users(client, ids, q="CLI-GROW")) == {"gus@example.com"}
    assert users(client, ids, q="nobody-has-this")["total"] == 0


def test_search_treats_percent_and_underscore_literally(env):
    client, _, ids = env
    assert emails(users(client, ids, q="100%")) == {"odd@example.com"}
    assert emails(users(client, ids, q="Fr_d")) == set()  # "_" is not a one-character wildcard (it would match "Fred")
    assert emails(users(client, ids, q="Real_Name")) == {"odd@example.com"}
    assert users(client, ids, q="%")["total"] == 1  # only the one account whose name contains a real "%"


def test_sorting(env):
    client, _, ids = env
    names = [i["name"] for i in users(client, ids, sort="name", order="asc")["items"]]
    assert names == sorted(names, key=str.lower)
    assert [i["name"] for i in users(client, ids, sort="name", order="desc")["items"]] == list(reversed(names))
    dates = [i["created_at"] for i in users(client, ids, sort="created_at", order="desc")["items"]]
    assert dates == sorted(dates, reverse=True)
    assert [i["created_at"] for i in users(client, ids, sort="created_at", order="asc")["items"]] == sorted(dates)


def test_pagination_covers_everyone_exactly_once(env):
    client, _, ids = env
    seen = []
    first = users(client, ids, page=1, page_size=5, sort="name", order="asc")
    assert first["total"] == 12 and first["pages"] == 3 and len(first["items"]) == 5
    for page in (1, 2, 3):
        seen += [i["id"] for i in users(client, ids, page=page, page_size=5, sort="name", order="asc")["items"]]
    assert len(seen) == 12 and len(set(seen)) == 12
    assert users(client, ids, page=4, page_size=5)["items"] == []


def test_bad_query_values_are_rejected(env):
    client, _, ids = env
    h = H(ids, "admin")
    for params in ({"plan": "gold"}, {"status": "x"}, {"sort": "password"}, {"order": "up"}, {"page": 0}, {"page_size": 101}, {"q": "x" * 101}):
        assert client.get("/api/admin/users", params=params, headers=h).status_code == 422, params


def test_rows_show_the_real_plan_and_status(env):
    client, _, ids = env
    by_email = {i["email"]: i for i in users(client, ids, page_size=100)["items"]}
    assert by_email["lena@example.com"]["plan"] == "Free" and by_email["lena@example.com"]["stored_plan"] == "Pro"
    assert by_email["fred@example.com"]["stored_plan"] is None
    mia = by_email["mia@example.com"]
    assert (mia["plan"], mia["account_type"], mia["workspace_owner_name"]) == ("Starter", "Member", "Sam Starter")
    assert mia["subscription_state"] == "active" and mia["subscription_start"] is not None
    gus, cy, sam = by_email["gus@example.com"], by_email["cy@example.com"], by_email["sam@example.com"]
    assert (gus["plan_status"], gus["subscription_state"], gus["period_ended"]) == ("Active", "expired", True)
    assert (cy["plan_status"], cy["subscription_state"]) == ("Cancelled", "cancelled")
    assert sam["subscription_state"] == "active" and sam["subscription_end"] > sam["subscription_start"]
    assert by_email["eve@example.com"]["subscription_start"] is None  # no plan invoice on record
    assert by_email["unv@example.com"]["account_status"] == "Unverified"


def test_list_never_carries_secrets(env):
    client, _, ids = env
    text = client.get("/api/admin/users", params={"page_size": 100}, headers=H(ids, "admin")).text.lower()
    for word in ("hashed_password", "not-a-real-hash", "avatar", "data:image", "token"):
        assert word not in text, word


# ── User details ────────────────────────────────────────────────────────────────────────────────

def test_detail_for_an_owner(env):
    client, _, ids = env
    r = client.get(f"/api/admin/users/{ids['starter']}", headers=H(ids, "admin"))
    assert r.status_code == 200
    d = r.json()
    assert d["profile"]["email"] == "sam@example.com" and d["profile"]["account_type"] == "Owner"
    assert d["profile"]["workspace_members"] == 1
    assert d["subscription"]["plan"] == "Starter" and d["subscription"]["subscription_state"] == "active"
    assert d["subscription"]["limits"] == {"monthly_profiles": 100, "files_per_upload": 10, "max_jobs": 10}
    assert d["subscription"]["advanced_intelligence"]["active"] is False
    assert [h["number"] for h in d["history"]] == ["HS-T-1"] and d["history"][0]["kind"] == "Plan purchase"
    assert d["usage"]["jobs"] == 1 and d["usage"]["candidates_total"] == 1
    assert d["usage"]["screenings_this_cycle"] == 1 and d["usage"]["monthly_limit"] == 100


def test_detail_for_a_member_shows_the_owners_plan(env):
    client, _, ids = env
    d = client.get(f"/api/admin/users/{ids['member']}", headers=H(ids, "admin")).json()
    assert d["profile"]["account_type"] == "Member" and d["profile"]["workspace_owner"]["email"] == "sam@example.com"
    assert d["subscription"]["plan"] == "Starter"
    assert d["usage"]["candidates_total"] == 1  # works on the owner's data


def test_detail_enterprise_has_no_monthly_cap(env):
    client, _, ids = env
    d = client.get(f"/api/admin/users/{ids['enterprise']}", headers=H(ids, "admin")).json()
    assert d["usage"]["monthly_limit"] is None and d["subscription"]["limits"]["max_jobs"] is None


def test_detail_never_carries_secrets(env):
    client, _, ids = env
    for who in ("starter", "member", "plain", "legacy"):
        text = client.get(f"/api/admin/users/{ids[who]}", headers=H(ids, "admin")).text.lower()
        for word in ("hashed_password", "not-a-real-hash", "avatar", "data:image", "token", "password"):
            assert word not in text, (who, word)
        assert "total" not in client.get(f"/api/admin/users/{ids[who]}", headers=H(ids, "admin")).json()["history"].__str__()


def test_detail_unknown_user_is_404(env):
    client, _, ids = env
    assert client.get("/api/admin/users/does-not-exist", headers=H(ids, "admin")).status_code == 404


def test_admin_responses_are_not_cached(env):
    client, _, ids = env
    assert client.get("/api/admin/overview", headers=H(ids, "admin")).headers["cache-control"] == "no-store"


# ── Enterprise invoice (the panel's only write action) ──────────────────────────────────────────

def _invoice_body(**over):
    return {"amount": 25000, "months": 12, "start_date": NOW.date().isoformat(), **over}


def test_enterprise_invoice_is_admin_only(env):
    client, Session, ids = env
    url = f"/api/admin/users/{ids['free']}/enterprise-invoice"
    assert client.post(url, json=_invoice_body()).status_code == 401
    for who in ("plain", "free", "unverified_admin"):
        assert client.post(url, json=_invoice_body(), headers=H(ids, who)).status_code == 403
    db = Session()
    assert db.query(Invoice).filter(Invoice.user_id == ids["free"]).count() == 0
    assert db.get(User, ids["free"]).plan == "Free"
    db.close()


def test_enterprise_invoice_is_recorded_shown_to_the_customer_and_activates_the_plan(env):
    client, _, ids = env
    r = client.post(f"/api/admin/users/{ids['free']}/enterprise-invoice", json=_invoice_body(), headers=H(ids, "admin"))
    assert r.status_code == 201, r.text
    mine = client.get("/api/billing/invoices", headers=H(ids, "free")).json()
    assert len(mine) == 1
    inv = mine[0]
    assert (inv["number"], inv["plan_name"], inv["months"], inv["subtotal"], inv["total"]) == (r.json()["number"], "Enterprise", 12, 25000, 25000)
    assert inv["advanced"] is False and inv["status"] == "Paid"
    start, end = datetime.fromisoformat(inv["period_start"]), datetime.fromisoformat(inv["period_end"])
    assert (end - start).days == 28 * 12
    assert client.get("/api/auth/me", headers=H(ids, "free")).json()["plan"] == "Enterprise"


def test_the_same_period_cannot_be_invoiced_twice(env):
    client, _, ids = env
    url = f"/api/admin/users/{ids['enterprise']}/enterprise-invoice"
    assert client.post(url, json=_invoice_body(), headers=H(ids, "admin")).status_code == 201
    again = client.post(url, json=_invoice_body(), headers=H(ids, "admin"))
    assert again.status_code == 409
    later = (NOW + timedelta(days=28 * 12 + 1)).date().isoformat()
    assert client.post(url, json=_invoice_body(start_date=later), headers=H(ids, "admin")).status_code == 201


@pytest.mark.parametrize("who, body, code", [
    ("member", {}, 400),
    ("free", {"amount": 0}, 422),
    ("free", {"amount": -5}, 422),
    ("free", {"amount": 10.5}, 422),
    ("free", {"months": 0}, 422),
    ("free", {"start_date": "2001-01-01"}, 400),
    ("free", {"start_date": (NOW - timedelta(days=90)).date().isoformat(), "months": 1}, 400),
])
def test_bad_enterprise_invoices_are_refused(env, who, body, code):
    client, Session, ids = env
    r = client.post(f"/api/admin/users/{ids[who]}/enterprise-invoice", json=_invoice_body(**body), headers=H(ids, "admin"))
    assert r.status_code == code, r.text
    db = Session()
    assert db.query(Invoice).filter(Invoice.user_id == ids[who]).count() == 0
    db.close()
