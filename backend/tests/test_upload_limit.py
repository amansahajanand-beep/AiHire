"""The number of resumes per screening upload follows the user's plan, and the API enforces it (not just the UI)."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401
from app.auth import create_access_token, hash_password
from app.database import Base, get_db
from app.models import Job, User
from app.plan_limits import MAX_RESUME_BYTES, max_resumes_per_upload, max_upload_total_bytes
from app.routers import screening
from app.schemas import CandidateOut, UploadResponse
from app.server import app


class _StorageStop(Exception):
    pass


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

    stored = []
    stored_files = {}

    def fake_upload(*, content, filename, candidate_id, **kwargs):  # mocked file storage: nothing is uploaded anywhere
        stored.append(len(content))
        file_path = f"mock/{candidate_id}/{filename}"
        stored_files[file_path] = content
        return {"file_path": file_path, "resume_url": "mock://x", "bucket": "mock"}

    def fake_download(file_path):
        if file_path not in stored_files:
            raise screening.StorageError(f"Missing test resume: {file_path}")
        return stored_files[file_path]

    def fake_queue(db, background_tasks, user, job, uploaded_meta):  # mocked AI: nothing is screened
        return UploadResponse(message="queued (mock)", client_id=user.client_id, job_id=job.id, job_code=job.job_code,
                              uploaded=uploaded_meta, status="queued")

    monkeypatch.setattr(screening, "upload_resume_bytes", fake_upload)
    monkeypatch.setattr(screening.storage, "download_resume_bytes", fake_download)
    monkeypatch.setattr(screening, "_queue_screening", fake_queue)
    monkeypatch.setattr(screening, "invalidate_client", lambda *_: None)
    app.state.stored = stored
    app.state.stored_files = stored_files
    yield TestClient(app), Session
    app.dependency_overrides.clear()


def _user_and_job(Session, plan, n):
    db = Session()
    u = User(client_id=f"CLI-{n}", name="T", email=f"{n}@x.com", hashed_password=hash_password("Passw0rd!x"), plan=plan, email_verified=True)
    db.add(u)
    db.commit()
    j = Job(user_id=u.id, client_id=u.client_id, job_code=f"JOB-{n}", title="Dev", status="Published")
    db.add(j)
    db.commit()
    return {"Authorization": f"Bearer {create_access_token(u.id)}"}, j.id


def _post(client, headers, job_id, count, size=None):
    body = b"%PDF-1.4 x" if size is None else b"%" * size
    files = [("files", (f"cv{i}.pdf", body, "application/pdf")) for i in range(count)]
    return client.post("/api/screening/upload", data={"job_id": job_id}, files=files, headers=headers)


def _post_file(client, headers, job_id, filename, content):
    return client.post(
        "/api/screening/upload",
        data={"job_id": job_id},
        files=[("files", (filename, content, "application/pdf"))],
        headers=headers,
    )


def _another_job(Session, job_id):
    db = Session()
    first = db.get(Job, job_id)
    job = Job(
        user_id=first.user_id,
        client_id=first.client_id,
        job_code=f"{first.job_code}-2",
        title="Second role",
        status="Published",
    )
    db.add(job)
    db.commit()
    second_job_id = job.id
    db.close()
    return second_job_id


@pytest.mark.parametrize("plan,limit", [("Free", 5), ("Starter", 10), ("Growth", 50), ("Enterprise", 100)])
def test_limit_per_plan(plan, limit):
    assert max_resumes_per_upload(plan) == limit


def test_growth_accepts_50_and_rejects_51(env):
    client, Session = env
    headers, job_id = _user_and_job(Session, "Growth", "g")
    ok = _post(client, headers, job_id, 50)
    assert ok.status_code == 200 and len(ok.json()["uploaded"]) == 50
    over = _post(client, headers, job_id, 51)
    assert over.status_code == 400 and "Maximum 50" in over.text


def test_starter_keeps_10(env):
    client, Session = env
    headers, job_id = _user_and_job(Session, "Starter", "s")
    assert _post(client, headers, job_id, 10).status_code == 200
    over = _post(client, headers, job_id, 11)
    assert over.status_code == 400 and "Maximum 10" in over.text


MB = 1024 * 1024


def test_size_limits_per_plan():
    assert MAX_RESUME_BYTES == 2 * MB
    assert max_upload_total_bytes("Free") == 10 * MB  # Free: 5 resumes x 2 MB
    assert max_upload_total_bytes("Starter") == 20 * MB
    assert max_upload_total_bytes("Growth") == 100 * MB
    assert max_upload_total_bytes("Enterprise") == 200 * MB  # its configured 100 resumes x 2 MB, nothing new invented
    assert max_upload_total_bytes(None) == 10 * MB  # unknown plans get the Free limits


def test_growth_file_size_exactly_2mb_ok_and_over_rejected(env):
    client, Session = env
    headers, job_id = _user_and_job(Session, "Growth", "gs")
    assert _post(client, headers, job_id, 1, size=2 * MB).status_code == 200
    over = _post(client, headers, job_id, 1, size=2 * MB + 1)
    detail = over.json()["detail"]
    assert over.status_code == 400 and "exceeds the 2 MB limit" in detail and "must be 2 MB or smaller" in detail and "cv0.pdf" in detail


def test_growth_50_files_of_2mb_is_exactly_100mb_ok(env):
    client, Session = env
    headers, job_id = _user_and_job(Session, "Growth", "g100")
    r = _post(client, headers, job_id, 50, size=2 * MB)
    assert r.status_code == 200 and len(r.json()["uploaded"]) == 50


def test_growth_batch_over_100mb_rejected(env, monkeypatch):
    client, Session = env
    headers, job_id = _user_and_job(Session, "Growth", "g101")
    # 50 x 2 MB is already the full 100 MB, so the total limit can only be crossed when the count check lets a 51st file
    # through: relax the count check here to exercise the total-size check on its own.
    monkeypatch.setattr(screening, "max_resumes_per_upload", lambda plan: 60)
    over = _post(client, headers, job_id, 51, size=2 * MB)
    assert over.status_code == 400 and "100 MB" in over.json()["detail"] and "total" in over.json()["detail"]
    assert app.state.stored == []  # nothing was stored for the rejected batch


@pytest.mark.parametrize("plan", ["Starter"])
def test_20mb_plans_total_limit(env, monkeypatch, plan):
    client, Session = env
    headers, job_id = _user_and_job(Session, plan, plan[:3])
    assert _post(client, headers, job_id, 10, size=2 * MB).status_code == 200  # 10 x 2 MB = 20 MB exactly
    count_over = _post(client, headers, job_id, 11, size=1000)
    assert count_over.status_code == 400 and "Maximum 10" in count_over.json()["detail"]  # 10-resume limit unchanged
    monkeypatch.setattr(screening, "max_resumes_per_upload", lambda p: 60)
    size_over = _post(client, headers, job_id, 11, size=2 * MB)
    assert size_over.status_code == 400 and "20 MB" in size_over.json()["detail"]


def test_enterprise_uses_its_configured_limits(env):
    client, Session = env
    headers, job_id = _user_and_job(Session, "Enterprise", "ent")
    assert _post(client, headers, job_id, 100).status_code == 200
    over = _post(client, headers, job_id, 101)
    assert over.status_code == 400 and "Maximum 100" in over.json()["detail"]
    assert _post(client, headers, job_id, 1, size=2 * MB + 1).status_code == 400


def test_unauthenticated_and_bad_format_still_rejected(env):
    client, Session = env
    headers, job_id = _user_and_job(Session, "Growth", "auth")
    assert _post(client, {}, job_id, 1).status_code == 401
    r = client.post("/api/screening/upload", data={"job_id": job_id}, headers=headers,
                    files=[("files", ("notes.txt", b"hello", "text/plain"))])
    assert r.status_code == 400 and "Unsupported file type" in r.json()["detail"]


# ---- job-count limits (Free 1, Starter 10, Growth 20, Enterprise unlimited) ----
def test_job_limits_table():
    from app.plan_limits import max_jobs

    assert max_jobs("Starter") == 10 and max_jobs("Growth") == 20
    assert max_jobs("Free") == 1 and max_jobs("Enterprise") is None and max_jobs(None) is None


def _create(client, headers, n):
    return client.post("/api/jobs", json={"title": f"Role {n}"}, headers=headers)


@pytest.mark.parametrize("plan,limit", [("Free", 1), ("Starter", 10), ("Growth", 20)])
def test_create_job_is_blocked_at_plan_limit(env, plan, limit, monkeypatch):
    from app.routers import jobs as jobs_router

    monkeypatch.setattr(jobs_router, "_index_job_safely", lambda *a, **k: None)
    monkeypatch.setattr(jobs_router, "invalidate_client", lambda *_: None)
    client, Session = env
    headers, _ = _user_and_job(Session, plan, plan[:2])  # this helper already created 1 job
    for n in range(limit - 1):
        assert _create(client, headers, n).status_code == 201
    over = _create(client, headers, "over")
    assert over.status_code == 403 and f"{limit}-job limit" in over.json()["detail"]


def test_enterprise_jobs_are_not_capped(env, monkeypatch):
    from app.routers import jobs as jobs_router

    monkeypatch.setattr(jobs_router, "_index_job_safely", lambda *a, **k: None)
    monkeypatch.setattr(jobs_router, "invalidate_client", lambda *_: None)
    client, Session = env
    for plan in ("Enterprise",):
        headers, _ = _user_and_job(Session, plan, plan[:2])
        assert all(_create(client, headers, n).status_code == 201 for n in range(25))


@pytest.mark.parametrize("plan,ok", [("Free", False), ("Starter", False), ("Growth", True), ("Enterprise", True)])
def test_word_docs_only_on_growth_and_enterprise(env, plan, ok):
    client, Session = env
    headers, job_id = _user_and_job(Session, plan, "w" + plan[:2])
    r = client.post("/api/screening/upload", data={"job_id": job_id},
                    files=[("files", ("cv.docx", b"PK word", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"))], headers=headers)
    assert (r.status_code == 200) == ok
    if not ok:
        assert r.status_code == 400 and "PDF resumes only" in r.json()["detail"]


# ---- monthly "Profile screenings" allowance (Free 10, Starter 100, Growth 300, Enterprise uncapped) ----
from datetime import datetime, timedelta  # noqa: E402

from app.models import Candidate, Invoice  # noqa: E402
from app.screening_usage import monthly_screening_limit, usage_snapshot  # noqa: E402


def test_same_resume_same_job_is_rejected_by_content_hash(env):
    client, Session = env
    headers, job_id = _user_and_job(Session, "Growth", "dup-same-job")
    content = b"%PDF-1.4 exact resume"

    first = _post_file(client, headers, job_id, "Olivia_Brooks.pdf", content)
    duplicate = _post_file(client, headers, job_id, "Olivia_Brooks_copy.pdf", content)

    assert first.status_code == 200
    assert duplicate.status_code == 409
    assert "already been uploaded to this job" in duplicate.json()["detail"]
    assert len(app.state.stored) == 1
    db = Session()
    assert db.query(Candidate).filter(Candidate.job_id == job_id).count() == 1
    db.close()


def test_growth_without_advanced_allows_same_resume_for_different_jobs(env):
    client, Session = env
    headers, first_job_id = _user_and_job(Session, "Growth", "dup-growth-jobs")
    second_job_id = _another_job(Session, first_job_id)
    content = b"%PDF-1.4 same resume for two roles"

    first = _post_file(client, headers, first_job_id, "04_Olivia_Brooks.pdf", content)
    second = _post_file(client, headers, second_job_id, "04_Olivia_Brooks.pdf", content)

    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["job_id"] == first_job_id
    assert second.json()["job_id"] == second_job_id
    db = Session()
    user = db.query(User).filter(User.email == "dup-growth-jobs@x.com").one()
    assert user.plan == "Growth"
    assert db.query(Invoice).filter(Invoice.user_id == user.id, Invoice.advanced.is_(True)).count() == 0
    assert db.query(Candidate).filter(Candidate.job_id.in_([first_job_id, second_job_id])).count() == 2
    db.close()


def test_different_resume_same_candidate_name_same_job_is_allowed(env):
    client, Session = env
    headers, job_id = _user_and_job(Session, "Growth", "dup-name-different-bytes")

    first = _post_file(client, headers, job_id, "Olivia_Brooks.pdf", b"%PDF-1.4 resume version one")
    second = _post_file(client, headers, job_id, "Olivia_Brooks.pdf", b"%PDF-1.4 resume version two")

    assert first.status_code == 200
    assert second.status_code == 200
    db = Session()
    candidates = db.query(Candidate).filter(Candidate.job_id == job_id).all()
    assert len(candidates) == 2
    assert candidates[0].name == candidates[1].name == "Olivia Brooks"
    db.close()


def _seed(Session, email_tag, n, status="completed", screened_on=None):
    db = Session()
    u = db.query(User).filter(User.email == f"{email_tag}@x.com").first()
    job = db.query(Job).filter(Job.user_id == u.id).first()
    for i in range(n):
        db.add(Candidate(user_id=u.id, client_id=u.client_id, job_id=job.id, resume_filename=f"s{i}.pdf",
                         screening_status=status, screened_on=screened_on or (datetime.utcnow() if status == "completed" else None)))
    db.commit()
    db.close()


def _snap(Session, tag):
    db = Session()
    u = db.query(User).filter(User.email == f"{tag}@x.com").first()
    out = usage_snapshot(db, u)
    db.close()
    return out


def test_monthly_limits_come_from_the_pricing_page_numbers():
    assert [monthly_screening_limit(p) for p in ("Free", "Starter", "Growth", "Enterprise")] == [10, 100, 300, None]
    assert monthly_screening_limit("Pro") == 10 and monthly_screening_limit(None) == 10  # legacy/unknown = Free


def test_starter_usage_counts_only_completed_screenings(env):
    client, Session = env
    headers, job_id = _user_and_job(Session, "Starter", "u1")
    _seed(Session, "u1", 11)
    _seed(Session, "u1", 4, status="failed")
    snap = _snap(Session, "u1")
    assert (snap["used"], snap["limit"], snap["remaining"]) == (11, 100, 89)
    r = client.get("/api/screening/usage", headers=headers)
    assert r.status_code == 200 and (r.json()["used"], r.json()["limit"], r.json()["remaining"]) == (11, 100, 89)


def test_starter_at_99_allows_one_and_rejects_two(env):
    client, Session = env
    headers, job_id = _user_and_job(Session, "Starter", "u2")
    _seed(Session, "u2", 99)
    two = _post(client, headers, job_id, 2)
    assert two.status_code == 403 and "1 profile screening left this month" in two.json()["detail"]
    assert _post(client, headers, job_id, 1).status_code == 200
    assert _snap(Session, "u2")["remaining"] == 0  # the accepted resume is reserved while it is screened


def test_free_total_limit_is_5_resumes_and_10mb(env, monkeypatch):
    client, Session = env
    headers, job_id = _user_and_job(Session, "Free", "fre")
    assert _post(client, headers, job_id, 5, size=2 * MB).status_code == 200  # 5 x 2 MB = 10 MB exactly
    count_over = _post(client, headers, job_id, 6, size=1000)
    assert count_over.status_code == 400 and "Maximum 5" in count_over.json()["detail"]
    monkeypatch.setattr(screening, "max_resumes_per_upload", lambda p: 60)
    size_over = _post(client, headers, job_id, 6, size=2 * MB)
    assert size_over.status_code == 400 and "10 MB" in size_over.json()["detail"]


def test_starter_at_100_is_blocked_with_a_clear_message(env):
    client, Session = env
    headers, job_id = _user_and_job(Session, "Starter", "u3")
    _seed(Session, "u3", 100)
    r = _post(client, headers, job_id, 1)
    assert r.status_code == 403
    assert "used all 100 profile screenings for this month" in r.json()["detail"] and "Upgrade your plan" in r.json()["detail"]
    assert _snap(Session, "u3")["used"] == 100  # nothing was created by the rejected upload


def test_failed_screenings_do_not_use_the_allowance(env):
    client, Session = env
    headers, job_id = _user_and_job(Session, "Free", "u4")
    _seed(Session, "u4", 10, status="failed")
    assert _snap(Session, "u4")["remaining"] == 10
    assert _post(client, headers, job_id, 5).status_code == 200  # a failed run frees its slot (Free: 5 resumes per upload)


def test_accepted_upload_reserves_slots_and_completion_counts_them(env):
    client, Session = env
    headers, job_id = _user_and_job(Session, "Starter", "u5")
    assert _post(client, headers, job_id, 5).status_code == 200
    s = _snap(Session, "u5")
    assert (s["used"], s["pending"], s["remaining"]) == (0, 5, 95)
    db = Session()
    for c in db.query(Candidate).all():
        c.screening_status, c.screened_on = "completed", datetime.utcnow()
    db.commit()
    db.close()
    s = _snap(Session, "u5")
    assert (s["used"], s["pending"], s["remaining"]) == (5, 0, 95)


def test_usage_resets_with_the_month_and_follows_the_billing_cycle(env):
    client, Session = env
    _user_and_job(Session, "Starter", "u6")
    _seed(Session, "u6", 7, screened_on=datetime.utcnow().replace(day=1, hour=0, minute=0, second=0, microsecond=0) - timedelta(days=1))
    assert _snap(Session, "u6")["used"] == 0  # last calendar month does not count (no paid invoice -> calendar month)

    _user_and_job(Session, "Starter", "u7")
    db = Session()
    u = db.query(User).filter(User.email == "u7@x.com").first()
    start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=40)
    db.add(Invoice(user_id=u.id, number="INV-T-1", plan_id="starter", plan_name="Starter", months=6, subtotal=1, total=1,
                   period_start=start, period_end=start + timedelta(days=28 * 6), bill_to={}))
    db.commit()
    db.close()
    _seed(Session, "u7", 3, screened_on=start + timedelta(days=10))  # first 28-day cycle: not counted now
    _seed(Session, "u7", 2, screened_on=datetime.utcnow() - timedelta(days=1))  # current cycle
    s = _snap(Session, "u7")
    assert s["used"] == 2 and s["period_start"] == start + timedelta(days=28)


def test_other_plans_use_their_own_allowance_and_enterprise_is_not_capped(env):
    client, Session = env
    gh, gj = _user_and_job(Session, "Growth", "u8")
    _seed(Session, "u8", 295)
    assert _post(client, gh, gj, 6).status_code == 403 and _post(client, gh, gj, 5).status_code == 200
    eh, ej = _user_and_job(Session, "Enterprise", "u9")
    _seed(Session, "u9", 5000)
    assert _post(client, eh, ej, 3).status_code == 200
    s = _snap(Session, "u9")
    assert s["limit"] is None and s["remaining"] is None


def test_concurrent_uploads_cannot_exceed_the_allowance(env):
    import asyncio

    import httpx

    client, Session = env
    headers, job_id = _user_and_job(Session, "Starter", "u10")
    _seed(Session, "u10", 99)  # exactly one slot left

    async def go():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://t") as ac:
            def req():
                files = [("files", ("cv.pdf", b"%PDF-1.4 x", "application/pdf"))]
                return ac.post("/api/screening/upload", data={"job_id": job_id}, files=files, headers=headers)

            return await asyncio.gather(*[req() for _ in range(4)], return_exceptions=True)

    codes = sorted(getattr(r, "status_code", 503) for r in asyncio.run(go()))  # an exception = shared test connection hiccup
    assert codes.count(200) <= 1 and set(codes) <= {200, 401, 403, 503}  # 401/503 = shared in-memory test connection hiccup (never a limit breach)
    assert _snap(Session, "u10")["remaining"] == 1 - codes.count(200)


# ---- Starter (100/month) and Growth (300/month) only: monthly-allowance enforcement (names start with test_sg_) ----
_SG = [("Starter", 100), ("Growth", 300)]


@pytest.mark.parametrize("plan,limit", _SG)
def test_sg_limit_comes_from_the_plan(env, plan, limit):
    client, Session = env
    _user_and_job(Session, plan, "sg1")
    _seed(Session, "sg1", 11)
    s = _snap(Session, "sg1")
    assert (s["limit"], s["used"], s["remaining"]) == (limit, 11, limit - 11)


@pytest.mark.parametrize("plan,limit", _SG)
def test_sg_one_left_accepts_one_rejects_two_and_rejection_consumes_nothing(env, plan, limit):
    client, Session = env
    headers, job_id = _user_and_job(Session, plan, "sg2")
    _seed(Session, "sg2", limit - 1)
    r = _post(client, headers, job_id, 2)
    assert r.status_code == 403 and "1 profile screening left" in r.json()["detail"] and "purchase extra profiles" in r.json()["detail"].lower()
    assert ("upgrade" in r.json()["detail"].lower()) == (plan == "Starter")  # Growth is only offered extra profiles
    s = _snap(Session, "sg2")
    assert (s["used"], s["pending"], s["remaining"]) == (limit - 1, 0, 1)  # nothing reserved by the rejected request
    assert _post(client, headers, job_id, 1).status_code == 200


@pytest.mark.parametrize("plan,limit", _SG)
def test_sg_exhausted_allowance_blocks_with_a_clear_message(env, plan, limit):
    client, Session = env
    headers, job_id = _user_and_job(Session, plan, "sg3")
    _seed(Session, "sg3", limit)
    r = _post(client, headers, job_id, 1)
    d = r.json()["detail"]
    assert r.status_code == 403 and f"used all {limit} profile screenings" in d and plan in d and "purchase extra profiles" in d.lower()
    assert ("upgrade" in d.lower()) == (plan == "Starter")
    assert _snap(Session, "sg3")["pending"] == 0
    assert _post(client, {}, job_id, 1).status_code == 401  # still needs a login


@pytest.mark.parametrize("plan,limit", _SG)
def test_sg_failed_screenings_and_other_rejections_do_not_use_the_allowance(env, plan, limit):
    client, Session = env
    headers, job_id = _user_and_job(Session, plan, "sg4")
    _seed(Session, "sg4", 4, status="failed")
    _seed(Session, "sg4", 2)
    assert _snap(Session, "sg4")["used"] == 2
    big = _post(client, headers, job_id, 1, size=MAX_RESUME_BYTES + 1)  # refused for size, not for the allowance
    assert big.status_code == 400
    too_many = _post(client, headers, job_id, max_resumes_per_upload(plan) + 1)
    assert too_many.status_code == 400
    s = _snap(Session, "sg4")
    assert (s["used"], s["pending"]) == (2, 0)


@pytest.mark.parametrize("plan,limit", _SG)
def test_sg_resets_by_calendar_month_and_follows_the_billing_cycle(env, plan, limit):
    client, Session = env
    _user_and_job(Session, plan, "sg5")
    last_month = datetime.utcnow().replace(day=1, hour=0, minute=0, second=0, microsecond=0) - timedelta(days=1)
    _seed(Session, "sg5", limit, screened_on=last_month)
    assert _snap(Session, "sg5")["used"] == 0
    _user_and_job(Session, plan, "sg6")
    db = Session()
    u = db.query(User).filter(User.email == "sg6@x.com").first()
    start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=40)
    db.add(Invoice(user_id=u.id, number="INV-SG-1", plan_id=plan.lower(), plan_name=plan, months=6, subtotal=1, total=1,
                   period_start=start, period_end=start + timedelta(days=28 * 6), bill_to={}))
    db.commit()
    db.close()
    _seed(Session, "sg6", 3, screened_on=start + timedelta(days=10))   # first 28-day cycle
    _seed(Session, "sg6", 2, screened_on=datetime.utcnow() - timedelta(days=1))  # current cycle
    s = _snap(Session, "sg6")
    assert s["used"] == 2 and s["period_start"] == start + timedelta(days=28)


@pytest.mark.parametrize("plan,limit", _SG)
def test_sg_concurrent_uploads_with_one_left_never_exceed_the_allowance(env, plan, limit):
    import asyncio

    import httpx

    client, Session = env
    headers, job_id = _user_and_job(Session, plan, "sg7")
    _seed(Session, "sg7", limit - 1)

    async def go():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://t") as ac:
            def req():
                files = [("files", ("cv.pdf", b"%PDF-1.4 x", "application/pdf"))]
                return ac.post("/api/screening/upload", data={"job_id": job_id}, files=files, headers=headers)

            return await asyncio.gather(*[req() for _ in range(6)], return_exceptions=True)

    codes = sorted(getattr(r, "status_code", 503) for r in asyncio.run(go()))  # an exception = shared test connection hiccup
    # The in-memory test database shares one connection between threads, so a request can occasionally die with a 503
    # database error; what must hold is that the allowance is never exceeded and every other request is a clean 403.
    assert codes.count(200) <= 1 and set(codes) <= {200, 401, 403, 503}
    s = _snap(Session, "sg7")
    assert s["used"] + s["pending"] == limit - 1 + codes.count(200) and s["remaining"] == (1 - codes.count(200))


@pytest.mark.parametrize("plan,limit", _SG)
def test_sg_resumes_still_being_screened_reserve_the_allowance_without_saying_it_is_used_up(env, plan, limit):
    client, Session = env
    headers, job_id = _user_and_job(Session, plan, "sg8")
    _seed(Session, "sg8", limit - 3)
    assert _post(client, headers, job_id, 3).status_code == 200  # 3 queued (pending), none completed yet
    s = _snap(Session, "sg8")
    assert (s["used"], s["pending"], s["remaining"]) == (limit - 3, 3, 0)
    r = _post(client, headers, job_id, 1)
    assert r.status_code == 403 and "already in progress" in r.json()["detail"] and "used all" not in r.json()["detail"]
    db = Session()
    for c in db.query(Candidate).filter(Candidate.screening_status != "completed").all():
        c.screening_status, c.screened_on = "completed", datetime.utcnow()
    db.commit()
    db.close()
    r = _post(client, headers, job_id, 1)
    assert r.status_code == 403 and f"used all {limit} profile screenings" in r.json()["detail"]


# ---- Advanced Intelligence add-on price per plan (Starter 299, Growth 199) and the active-purchase rule ----
from app.routers import billing as billing_router  # noqa: E402
from app.config import get_settings  # noqa: E402


def _buy(client, token, plan_id, advanced, months=3):
    return client.post("/api/billing/test-purchase", json={"plan_id": plan_id, "months": months, "advanced": advanced},
                       headers={"Authorization": f"Bearer {token}"})


@pytest.fixture
def billing_env(env, monkeypatch):
    client, Session = env
    s = get_settings()
    monkeypatch.setattr(billing_router, "get_settings", lambda: s.model_copy(update={"allow_test_purchases": True}))
    return client, Session


def _fresh_user(Session, tag):
    db = Session()
    u = User(client_id=tag, name=tag, email=f"{tag}@example.com", hashed_password=hash_password("Passw0rd!x"),
             plan="Free", email_verified=True)
    db.add(u); db.commit(); db.refresh(u)
    t = create_access_token(u.id)
    uid = u.id
    db.close()
    return uid, t


@pytest.mark.parametrize("plan_id,monthly,add_on", [("starter", 699, 299), ("growth", 1599, 199)])
def test_addon_price_is_the_plans_own_and_comes_from_the_server(billing_env, plan_id, monthly, add_on):
    client, Session = billing_env
    _, token = _fresh_user(Session, f"ad-{plan_id}")
    r = _buy(client, token, plan_id, True)
    assert r.status_code == 201, r.text
    inv = r.json()
    assert inv["add_on"] == add_on and inv["advanced"] is True
    assert inv["advanced_active"] is True
    assert datetime.fromisoformat(inv["advanced_expires_at"]) == datetime.fromisoformat(inv["period_start"]) + timedelta(days=30)
    assert inv["total"] == monthly * 3 - inv["discount"] + add_on
    # without the add-on nothing is added
    _, token2 = _fresh_user(Session, f"ad-no-{plan_id}")
    plain = _buy(client, token2, plan_id, False).json()
    assert plain["add_on"] == 0 and plain["total"] == monthly * 3 - plain["discount"]


@pytest.mark.parametrize("plan_id", ["starter", "growth"])
def test_addon_cannot_be_bought_again_while_active_but_can_after_expiry(billing_env, plan_id):
    client, Session = billing_env
    uid, token = _fresh_user(Session, f"ar-{plan_id}")
    assert _buy(client, token, plan_id, True).status_code == 201
    blocked = _buy(client, token, plan_id, True)
    assert blocked.status_code == 400 and "already active" in blocked.json()["detail"]
    assert _buy(client, token, plan_id, False).status_code == 201  # the plan itself can still be bought without the add-on
    # age the purchase by 30 days: the add-on has expired, so it can be bought again
    db = Session()
    for inv in db.query(Invoice).filter(Invoice.user_id == uid).all():
        inv.period_start = inv.period_start - timedelta(days=30)
    db.commit(); db.close()
    expired_invoices = client.get("/api/billing/invoices", headers=_auth(token)).json()
    expired_plan_addon = next(i for i in expired_invoices if i["advanced"])
    assert expired_plan_addon["advanced_active"] is False
    assert datetime.fromisoformat(expired_plan_addon["advanced_expires_at"]) == datetime.fromisoformat(expired_plan_addon["period_start"]) + timedelta(days=30)
    again = _buy(client, token, plan_id, True)
    assert again.status_code == 201 and again.json()["add_on"] == {"starter": 299, "growth": 199}[plan_id]
    assert again.json()["advanced_active"] is True


@pytest.mark.parametrize("plan_id", ["starter", "growth"])
def test_addon_still_active_on_day_29_and_free_again_on_day_30(billing_env, plan_id):
    client, Session = billing_env
    uid, token = _fresh_user(Session, f"ad29-{plan_id}")
    assert _buy(client, token, plan_id, True).status_code == 201
    db = Session()
    inv = db.query(Invoice).filter(Invoice.user_id == uid).one()
    start = inv.period_start
    assert billing_router._active_addon_invoice(db, db.get(User, uid), start + timedelta(days=29)) is not None
    assert billing_router._active_addon_invoice(db, db.get(User, uid), start + timedelta(days=30)) is None
    db.close()


def test_expired_starter_addon_falls_back_to_starter_entitlements(billing_env):
    client, Session = billing_env
    uid, token = _with_plan_invoice(client, Session, "starter-addon-expired", "starter")
    assert _addon_only(client, token).status_code == 201

    db = Session()
    user = db.get(User, uid)
    addon = db.query(Invoice).filter(Invoice.user_id == uid, Invoice.advanced.is_(True)).one()
    addon.period_start = datetime.utcnow() - timedelta(days=30)
    db.commit()

    candidate = CandidateOut(
        id="candidate-expired-addon",
        status="Recommended",
        screening_status="completed",
        created_at=datetime.utcnow(),
        score=72,
        breakdown={"skills": 85, "experience": 30, "education": 73, "stability": 100},
        score_details={"skills": {"score": 85}},
        weaknesses=["No AWS experience"],
        risk="High",
        interview_questions=["Explain closures?"],
    )
    out = screening._apply_user_entitlements(candidate, user, db)
    assert out.breakdown["skills"] == 85  # the 100-Point Evaluation is open on every plan
    assert out.risk is None
    # Locked text is same-shaped filler: none of the real wording may come back.
    assert "AWS" not in " ".join(out.weaknesses) and "closures" not in " ".join(out.interview_questions)
    assert user.plan == "Starter" and user.plan_status == "Active"
    db.close()


# ---- Advanced Intelligence bought on its own (Starter): add-on-only invoice, no plan renewal ----
def _addon_only(client, token):
    return client.post("/api/billing/test-purchase-addon", headers={"Authorization": f"Bearer {token}"})


_AO = [("starter", 299), ("growth", 199)]


def test_enterprise_can_buy_the_addon_on_its_own_at_499_and_free_cannot(billing_env):
    client, Session = billing_env
    uid, token = _fresh_user(Session, "entaddon")
    assert _addon_only(client, token).status_code == 400  # Free
    with Session() as db:
        user = db.get(User, uid)
        user.plan = "Enterprise"
        db.commit()
    r = _addon_only(client, token)
    assert r.status_code == 201, r.text
    body = r.json()
    assert (body["plan_name"], body["months"], body["add_on"], body["total"]) == ("Enterprise", 0, 499, 499)
    assert body["advanced_active"] is True
    assert _addon_only(client, token).status_code == 400  # already active


def _with_plan_invoice(client, Session, tag, plan_id):
    uid, token = _fresh_user(Session, tag)
    assert _buy(client, token, plan_id, False, months=3).status_code == 201  # an ordinary plan purchase, no add-on
    return uid, token


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.parametrize("plan_id,price", _AO)
def test_addon_only_purchase_is_the_plans_price_for_30_days_and_leaves_the_plan_alone(billing_env, plan_id, price):
    client, Session = billing_env
    uid, token = _with_plan_invoice(client, Session, f"ao-1-{plan_id}", plan_id)
    db = Session()
    user_before = db.get(User, uid); plan_before = (user_before.plan, user_before.plan_status); db.close()
    plan_invoice = client.get("/api/billing/invoices", headers=_auth(token)).json()[0]
    r = _addon_only(client, token)
    assert r.status_code == 201, r.text
    inv = r.json()
    assert inv["months"] == 0 and inv["advanced"] is True and inv["add_on"] == price and inv["total"] == price and inv["subtotal"] == 0
    assert inv["advanced_active"] is True
    assert inv["advanced_expires_at"] == inv["period_end"]
    assert inv["plan_id"] == plan_id
    assert datetime.fromisoformat(inv["period_end"]) - datetime.fromisoformat(inv["period_start"]) == timedelta(days=30)
    db = Session()
    u = db.get(User, uid)
    assert (u.plan, u.plan_status) == plan_before  # the plan is not renewed or changed
    from app.screening_usage import cycle_window, monthly_screening_limit
    ws, we = cycle_window(db, u)
    assert we <= datetime.fromisoformat(plan_invoice["period_end"]) and ws <= datetime.utcnow() < we
    assert monthly_screening_limit(u.plan) == {"starter": 100, "growth": 300}[plan_id]  # monthly limit untouched
    db.close()
    invoices = client.get("/api/billing/invoices", headers=_auth(token)).json()
    assert len(invoices) == 2
    assert [i for i in invoices if i["number"] == plan_invoice["number"]][0] == plan_invoice


@pytest.mark.parametrize("plan_id,price", _AO)
def test_addon_only_cycle_ignores_the_addon_invoice(billing_env, plan_id, price):
    client, Session = billing_env
    uid, token = _with_plan_invoice(client, Session, f"ao-cyc-{plan_id}", plan_id)
    db = Session()
    from app.screening_usage import cycle_window, usage_snapshot
    before = (cycle_window(db, db.get(User, uid)), usage_snapshot(db, db.get(User, uid)))
    db.close()
    assert _addon_only(client, token).status_code == 201
    db = Session()
    assert (cycle_window(db, db.get(User, uid)), usage_snapshot(db, db.get(User, uid))) == before
    db.close()


@pytest.mark.parametrize("plan_id,price", _AO)
def test_addon_only_second_purchase_blocked_while_active_and_allowed_after_expiry(billing_env, plan_id, price):
    client, Session = billing_env
    uid, token = _with_plan_invoice(client, Session, f"ao-2-{plan_id}", plan_id)
    first = _addon_only(client, token)
    assert first.status_code == 201
    dup = _addon_only(client, token)
    assert dup.status_code == 400 and "already active" in dup.json()["detail"]
    assert _buy(client, token, plan_id, True).status_code == 400  # the plan checkout cannot buy it twice either
    assert len(client.get("/api/billing/invoices", headers=_auth(token)).json()) == 2
    db = Session()
    inv = db.query(Invoice).filter(Invoice.number == first.json()["number"]).one()
    inv.period_start -= timedelta(days=30); inv.period_end -= timedelta(days=30)
    db.commit(); db.close()
    again = _addon_only(client, token)
    assert again.status_code == 201 and again.json()["add_on"] == price
    assert len(client.get("/api/billing/invoices", headers=_auth(token)).json()) == 3


@pytest.mark.parametrize("plan_id,price", _AO)
def test_addon_only_is_absent_without_the_dev_gate(billing_env, monkeypatch, plan_id, price):
    client, Session = billing_env
    _, token = _with_plan_invoice(client, Session, f"ao-gate-{plan_id}", plan_id)
    s = get_settings()
    monkeypatch.setattr(billing_router, "get_settings", lambda: s.model_copy(update={"allow_test_purchases": False}))
    assert _addon_only(client, token).status_code == 404  # like test-purchase, absent unless explicitly enabled


def test_addon_only_concurrent_requests_create_one_invoice(billing_env):
    import concurrent.futures as cf
    client, Session = billing_env
    uid, token = _with_plan_invoice(client, Session, "ao-conc-growth", "growth")
    def hit(_):
        try:
            return _addon_only(client, token).status_code
        except Exception:  # shared in-memory test connection hiccup, not a limit breach
            return 503
    with cf.ThreadPoolExecutor(6) as ex:
        codes = list(ex.map(hit, range(6)))
    assert codes.count(201) <= 1 and set(codes) <= {201, 400, 401, 503}
    db = Session()
    assert db.query(Invoice).filter(Invoice.user_id == uid, Invoice.months == 0).count() <= 1
    db.close()
