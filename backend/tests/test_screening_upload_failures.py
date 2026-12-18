"""Start AI Analysis: what happens when resume storage or the AI fails, and which screenings count.

Storage, the queue and the AI are all mocked here: nothing is uploaded anywhere and no AI service is called.
"""

from datetime import datetime
from types import SimpleNamespace

import httpx
import pytest
from botocore.exceptions import ClientError
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401
from app import storage
from app.auth import create_access_token, hash_password
from app.database import Base, get_db
from app.models import Candidate, Job, User
from app.routers import screening
from app.screening_usage import usage_snapshot
from app.server import app

PDF = b"%PDF-1.4 resume"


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
    monkeypatch.setattr(screening, "invalidate_client", lambda *_: None)
    yield TestClient(app), Session
    app.dependency_overrides.clear()


def _user_and_job(Session, plan="Starter"):
    db = Session()
    u = User(client_id="CLI-1", name="T", email="t@x.com", hashed_password=hash_password("Passw0rd!x"), plan=plan, email_verified=True)
    db.add(u)
    db.commit()
    j = Job(user_id=u.id, client_id=u.client_id, job_code="JOB-1", title="web developer", status="Published")
    db.add(j)
    db.commit()
    return {"Authorization": f"Bearer {create_access_token(u.id)}"}, j.id, u.id


def _post(client, headers, job_id, count):
    files = [("files", (f"cv{i}.pdf", PDF, "application/pdf")) for i in range(count)]
    return client.post("/api/screening/upload", data={"job_id": job_id}, files=files, headers=headers)


def _counts(Session, user_id):
    db = Session()
    try:
        user = db.get(User, user_id)
        snap = usage_snapshot(db, user)
        return db.query(Candidate).count(), snap["used"], snap["pending"]
    finally:
        db.close()


def _fake_store(monkeypatch):
    monkeypatch.setattr(screening, "upload_resume_bytes",
                        lambda *, content, filename, **kw: {"file_path": f"mock/{filename}", "resume_url": "mock://x", "bucket": "mock"})


def _run_in_background_recorder(monkeypatch):
    ran = []
    monkeypatch.setattr(screening, "_run_screening_batch", lambda ids: ran.extend(ids))
    return ran


# ---- the 502: resume storage failing ---------------------------------------------------------------------------

def test_unconfigured_storage_is_a_readable_503_and_nothing_is_kept(env, monkeypatch):
    client, Session = env
    headers, job_id, uid = _user_and_job(Session)
    blank = SimpleNamespace(spaces_key="", spaces_secret="", spaces_bucket="", spaces_region="blr1", spaces_endpoint="",
                            storage_backend="", app_env="development")
    monkeypatch.setattr(storage, "get_settings", lambda: blank)
    storage._client.cache_clear()
    storage._resolve.cache_clear()
    try:
        r = _post(client, headers, job_id, 4)
    finally:
        storage._client.cache_clear()
        storage._resolve.cache_clear()
    # 503, not 502: Cloudflare replaces the body of any origin 502/504, which hid this message behind "Request failed (502)"
    assert r.status_code == 503
    assert "Resume storage is not configured" in r.json()["detail"]
    assert "SPACES_KEY" in r.json()["detail"]
    assert _counts(Session, uid) == (0, 0, 0)  # no candidate rows, nothing counted, nothing reserved


def test_a_storage_provider_error_is_a_readable_503_and_nothing_is_kept(env, monkeypatch):
    client, Session = env
    headers, job_id, uid = _user_and_job(Session)

    def boom(**kw):
        raise storage.StorageError("Resume upload failed: An error occurred (AccessDenied) when calling PutObject")

    monkeypatch.setattr(screening, "upload_resume_bytes", boom)
    r = _post(client, headers, job_id, 2)
    assert r.status_code == 503
    assert "Resume upload failed" in r.json()["detail"]
    assert _counts(Session, uid) == (0, 0, 0)


def test_the_real_storage_function_turns_a_provider_error_into_a_storage_error(monkeypatch):
    class _Client:
        def put_object(self, **kw):
            raise ClientError({"Error": {"Code": "AccessDenied", "Message": "denied"}}, "PutObject")

    monkeypatch.setattr(storage, "is_local", lambda: False)  # the developer's .env may select local storage; test the Space path
    monkeypatch.setattr(storage, "_client", lambda: _Client())
    monkeypatch.setattr(storage, "_bucket", lambda: "b")
    with pytest.raises(storage.StorageError, match="Resume upload failed"):
        storage.upload_resume_bytes(content=PDF, filename="a.pdf", client_id="c", job_code="j", candidate_id="x")


def test_a_failure_on_the_third_of_four_files_keeps_none_of_them(env, monkeypatch):
    client, Session = env
    headers, job_id, uid = _user_and_job(Session)
    calls = []

    def flaky(*, content, filename, **kw):
        calls.append(filename)
        if len(calls) == 3:
            raise storage.StorageError("Resume upload failed: timeout")
        return {"file_path": f"mock/{filename}", "resume_url": "mock://x", "bucket": "mock"}

    monkeypatch.setattr(screening, "upload_resume_bytes", flaky)
    r = _post(client, headers, job_id, 4)
    assert r.status_code == 503
    assert len(calls) == 3  # it stopped at the failing file
    assert _counts(Session, uid) == (0, 0, 0)  # the two that were stored are not left behind as half a batch


# ---- batches that work ------------------------------------------------------------------------------------------

@pytest.mark.parametrize("count", [1, 4, 10])
def test_a_batch_within_the_limit_is_stored_and_handed_to_the_screening_run(env, monkeypatch, count):
    client, Session = env
    headers, job_id, uid = _user_and_job(Session)
    _fake_store(monkeypatch)
    ran = _run_in_background_recorder(monkeypatch)
    r = _post(client, headers, job_id, count)
    assert r.status_code == 200, r.text
    body = r.json()
    assert len(body["uploaded"]) == count and body["status"] == "background"
    assert sorted(ran) == sorted(u["candidate_id"] for u in body["uploaded"])  # every stored resume is screened
    total, used, pending = _counts(Session, uid)
    assert (total, used, pending) == (count, 0, count)  # reserved while processing, not yet counted as screened


# ---- the AI failing: failures are recorded and never counted -----------------------------------------------------

def _store_candidates(Session, uid, n):
    db = Session()
    job = db.query(Job).first()
    ids = []
    for i in range(n):
        c = Candidate(user_id=uid, client_id="CLI-1", job_id=job.id, name=f"C{i}", resume_filename=f"cv{i}.pdf",
                      file_path=f"mock/cv{i}.pdf", status="Pending", screening_status="processing")
        db.add(c)
        db.flush()
        ids.append(c.id)
    db.commit()
    db.close()
    return ids


def _patch_sessions(monkeypatch, Session):
    import app.database as database

    monkeypatch.setattr(database, "SessionLocal", Session)


@pytest.mark.parametrize("error", [RuntimeError("AI provider returned 500"), httpx.ReadTimeout("timed out")])
def test_an_ai_failure_or_timeout_marks_the_resume_failed_and_is_not_counted(env, monkeypatch, error):
    client, Session = env
    _, _, uid = _user_and_job(Session)
    (cid,) = _store_candidates(Session, uid, 1)
    _patch_sessions(monkeypatch, Session)

    def boom(db, candidate_id):
        raise error

    from app.rag import pipeline

    monkeypatch.setattr(pipeline, "screen_candidate", boom)
    screening._run_screening_task(cid)
    db = Session()
    c = db.get(Candidate, cid)
    assert c.screening_status == "failed" and c.remarks.startswith("Screening failed:")
    db.close()
    assert _counts(Session, uid) == (1, 0, 0)  # failed: not a completed screening, and its reservation is released


def test_two_successes_and_one_failure_count_exactly_two(env, monkeypatch):
    client, Session = env
    _, _, uid = _user_and_job(Session)
    ids = _store_candidates(Session, uid, 3)
    _patch_sessions(monkeypatch, Session)

    def screen(db, candidate_id):
        if candidate_id == ids[1]:
            raise RuntimeError("AI could not read this resume")
        c = db.get(Candidate, candidate_id)
        c.screening_status, c.screened_on, c.status = "completed", datetime.utcnow(), "Recommended"
        db.commit()
        return {"status": "ok"}

    from app.rag import pipeline

    monkeypatch.setattr(pipeline, "screen_candidate", screen)
    # _run_screening_batch maps this same task over a thread pool; the shared in-memory test database allows one connection,
    # so run the per-resume task one after another here.
    for cid in ids:
        screening._run_screening_task(cid)
    db = Session()
    states = {i: db.get(Candidate, i).screening_status for i in ids}
    db.close()
    assert states == {ids[0]: "completed", ids[1]: "failed", ids[2]: "completed"}
    assert _counts(Session, uid) == (3, 2, 0)  # used == 2, nothing left reserved


def test_a_queue_failure_for_one_resume_marks_it_failed_without_failing_the_request(env, monkeypatch):
    client, Session = env
    headers, job_id, uid = _user_and_job(Session)
    _fake_store(monkeypatch)
    monkeypatch.setattr(screening.job_queue, "configured", lambda: True)

    def publish(cid):
        raise httpx.ConnectError("queue unreachable")

    monkeypatch.setattr(screening.job_queue, "publish_screening", publish)
    r = _post(client, headers, job_id, 2)
    assert r.status_code == 200 and r.json()["status"] == "queued"
    db = Session()
    rows = db.query(Candidate).all()
    assert [c.screening_status for c in rows] == ["failed", "failed"]
    assert all("Could not queue screening" in c.remarks for c in rows)
    db.close()
    assert _counts(Session, uid) == (2, 0, 0)


# ---- unreadable files and large files -----------------------------------------------------------------------------

@pytest.mark.parametrize("data", [b"this is not a pdf at all", b"", b"PK\x03\x04 a zip renamed to .pdf"])
def test_a_file_that_is_not_a_pdf_fails_clearly_without_an_ai_read(data):
    from app.rag import parsing

    with pytest.raises(ValueError, match="not a valid PDF"):
        parsing.extract_text("resume.pdf", data, allow_ocr=False)


def test_a_damaged_real_pdf_still_goes_to_the_model_as_before():
    from app.rag import parsing

    with pytest.raises(parsing.ScannedPdf):  # has a PDF header but no readable text: handled by the AI read, as before
        parsing.extract_text("resume.pdf", b"%PDF-1.4\n1 0 obj\n<<", allow_ocr=False)


def test_a_large_pdf_within_the_2mb_limit_is_accepted(env, monkeypatch):
    client, Session = env
    headers, job_id, uid = _user_and_job(Session)
    _fake_store(monkeypatch)
    _run_in_background_recorder(monkeypatch)
    big = b"%PDF-1.4\n" + b"x" * (2 * 1024 * 1024 - 10)  # just under 2 MB
    r = client.post("/api/screening/upload", data={"job_id": job_id},
                    files=[("files", ("big.pdf", big, "application/pdf"))], headers=headers)
    assert r.status_code == 200, r.text
    assert _counts(Session, uid)[0] == 1

