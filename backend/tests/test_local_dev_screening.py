"""Local development support for Resume Screening: disk storage, SQLite similarity search, readable Gemini errors, and the
batch-status / retry endpoints. The AI (Gemini) is always mocked here; nothing leaves the machine."""

import math
from datetime import date, datetime
from types import SimpleNamespace

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401
from app import storage
from app.auth import create_access_token, hash_password
from app.database import Base, get_db
from app.models import Candidate, Job, User
from app.rag import gemini, parsing, pipeline, report, store
from app.routers import screening
from app.screening_usage import usage_snapshot
from app.server import app

PDF = b"%PDF-1.4 resume"


def _settings(tmp_path, **over):
    base = dict(storage_backend="local", local_storage_dir=str(tmp_path / "store"), app_env="development", secret_key="test-secret",
                spaces_key="", spaces_secret="", spaces_bucket="", spaces_region="blr1", spaces_endpoint="")
    base.update(over)
    return SimpleNamespace(**base)


@pytest.fixture()
def local_store(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "get_settings", lambda: _settings(tmp_path))
    storage._resolve.cache_clear()
    yield tmp_path / "store"
    storage._resolve.cache_clear()


# ---- local disk storage -------------------------------------------------------------------------------------------

def test_local_storage_round_trip(local_store):
    stored = storage.upload_resume_bytes(content=PDF, filename="Aarav Mehta.pdf", client_id="CLI-1", job_code="JOB-1", candidate_id="c1")
    assert stored["bucket"] == "local" and stored["file_path"] == "CLI-1/JOB-1/c1_Aarav Mehta.pdf"
    assert (local_store / "CLI-1" / "JOB-1" / "c1_Aarav Mehta.pdf").read_bytes() == PDF
    assert storage.download_resume_bytes(stored["file_path"]) == PDF
    assert stored["resume_url"].startswith("/api/local-files/CLI-1/JOB-1/")


def test_local_storage_cannot_escape_its_directory(local_store):
    with pytest.raises(storage.StorageError):
        storage.read_local("../outside.txt")
    with pytest.raises(storage.StorageError):
        storage.read_local("../../etc/passwd")


def test_local_storage_is_refused_in_production(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "get_settings", lambda: _settings(tmp_path, app_env="production"))
    with pytest.raises(storage.StorageError, match="development only"):
        storage.upload_resume_bytes(content=PDF, filename="a.pdf", client_id="c", job_code="j", candidate_id="x")


def test_local_storage_is_never_chosen_unless_asked_for(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "get_settings", lambda: _settings(tmp_path, storage_backend=""))
    assert storage.is_local() is False  # blank means Spaces (production behaviour), not a silent local fallback


def test_local_file_links_are_signed_and_expire(local_store):
    client = TestClient(app)
    stored = storage.upload_resume_bytes(content=PDF, filename="a.pdf", client_id="CLI-1", job_code="JOB-1", candidate_id="c1")
    url = stored["resume_url"]
    ok = client.get(url)
    assert ok.status_code == 200 and ok.content == PDF
    assert client.get(url.split("sig=")[0] + "sig=" + "0" * 64).status_code == 403  # wrong signature
    key = "CLI-1/JOB-1/c1_a.pdf"
    expired = f"/api/local-files/{key}?exp=1&sig={storage._sign_local(key, 1)}"
    assert client.get(expired).status_code == 403  # correctly signed but expired
    assert client.get("/api/local-files/CLI-1/JOB-1/c1_a.pdf").status_code == 403  # unsigned


# ---- SQLite similarity search --------------------------------------------------------------------------------------

@pytest.fixture()
def sqlite_db():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    yield Session
    engine.dispose()


def test_sqlite_similarity_search_ranks_by_cosine(sqlite_db):
    db = sqlite_db()
    store.replace_job_chunks(db, "job1", "c", [("skills", "React", [1.0, 0.0, 0.0]), ("education", "BE", [0.0, 1.0, 0.0])])
    store.replace_resume_chunks(db, "cand1", "c", [("skills", "React dev", [0.9, 0.1, 0.0]), ("work", "Java", [0.0, 0.2, 0.98]),
                                                   ("education", "B.E.", [0.05, 0.95, 0.0])])
    assert store.job_has_chunks(db, "job1") and store.resume_chunk_count(db, "cand1") == 3
    matches = store.match_job_to_resume(db, "job1", "cand1", top_k=2)
    assert [m["section"] for m in matches] == ["skills", "education"]
    skills = matches[0]["matches"]
    assert skills[0]["content"] == "React dev"
    assert skills[0]["sim"] == pytest.approx(0.9 / math.sqrt(0.9**2 + 0.1**2), abs=1e-9)  # exact cosine
    assert len(skills) == 2 and skills[0]["sim"] > skills[1]["sim"]
    assert matches[1]["matches"][0]["content"] == "B.E."


def test_sqlite_replace_copy_and_profiles(sqlite_db):
    db = sqlite_db()
    store.replace_resume_chunks(db, "a", "c", [("skills", "x", [1.0, 0.0])])
    store.replace_resume_chunks(db, "a", "c", [("skills", "y", [0.0, 1.0]), ("work", "z", [1.0, 0.0])])  # replaces, never appends
    assert store.resume_chunk_count(db, "a") == 2
    assert store.copy_resume_chunks(db, "a", "b", "c") == 2 and store.resume_chunk_count(db, "b") == 2
    store.save_resume_profile(db, "c", "hash1", {"skills": ["React"]}, "a")
    assert store.get_resume_profile(db, "c", "hash1") == ({"skills": ["React"]}, "a")
    assert store.get_resume_profile(db, "c", "other") is None
    store.save_job_profile(db, "job1", {"required_skills": ["React"]})
    assert store.get_job_profile(db, "job1") == {"required_skills": ["React"]}


# ---- the whole pipeline on SQLite (only the AI and the PDF reading are mocked) -------------------------------------

_VOCAB = ["react", "node", "python", "java", "developer", "engineer", "degree", "computer"]


def _fake_embed(texts, task_type=""):
    out = []
    for t in texts:
        low = t.lower()
        v = [float(low.count(w)) for w in _VOCAB] or [1.0]
        n = math.sqrt(sum(x * x for x in v)) or 1.0
        out.append([x / n for x in v])
    return out


def _seed(Session):
    db = Session()
    u = User(client_id="CLI-1", name="T", email="t@x.com", hashed_password=hash_password("Passw0rd!x"), plan="Growth", email_verified=True)
    db.add(u)
    db.commit()
    j = Job(user_id=u.id, client_id=u.client_id, job_code="JOB-1", title="web developer", skills="React, Node.js", status="Published")
    db.add(j)
    db.commit()
    return db, u, j


def test_pipeline_screens_a_resume_end_to_end_on_sqlite(sqlite_db, monkeypatch, local_store):
    db, u, j = _seed(sqlite_db)
    stored = storage.upload_resume_bytes(content=PDF + b" react node developer", filename="a.pdf", client_id=u.client_id, job_code=j.job_code, candidate_id="cand-a")
    c = Candidate(id="cand-a", user_id=u.id, client_id=u.client_id, job_id=j.id, name="Aarav", resume_filename="a.pdf",
                  file_path=stored["file_path"], status="Pending", screening_status="processing")
    db.add(c)
    db.commit()

    parsed = {"candidate_name": "Aarav Mehta", "applied_role": "web developer", "phone": "99", "email": "a@x.com", "location": "Pune",
              "skills": ["React", "Node"], "education": ["B.E. computer degree"],
              "experience": [{"company": "Acme", "designation": "React developer", "start": "2020-01", "end": "present", "summary": "react node developer"}]}
    monkeypatch.setattr(parsing, "extract_text", lambda *a, **k: "react node developer " * 20)
    monkeypatch.setattr(parsing, "parse_resume", lambda *a, **k: dict(parsed))
    monkeypatch.setattr(parsing, "parse_job", lambda job: {"title": job.title, "required_skills": ["React", "Node"], "min_years": 1,
                                                          "responsibilities": ["build react apps"], "education": ["degree"]})
    monkeypatch.setattr(gemini, "embed_texts", _fake_embed)
    monkeypatch.setattr(report, "generate_report", lambda *a, **k: {"career_progression": "steady", "risk_flags": [], "candidate_summary": "Good fit",
                                                                    "interview_questions": ["q1"], "ai_confidence": "High", "strengths": ["React"]})
    monkeypatch.setattr(pipeline, "invalidate_client", lambda *_: None)

    out = pipeline.screen_candidate(db, "cand-a")
    assert out["status"] == "completed" and out["total"] > 0
    db.refresh(c)
    assert c.screening_status == "completed"
    assert store.resume_chunk_count(db, "cand-a") > 0 and store.job_has_chunks(db, j.id)  # real vectors were stored and searched
    assert usage_snapshot(db, db.get(User, u.id))["used"] == 1


# ---- readable Gemini errors ----------------------------------------------------------------------------------------

@pytest.mark.parametrize("status,body,expect", [
    (400, {"error": {"message": "API key not valid. Please pass a valid API key."}}, "Check GEMINI_API_KEY"),
    (403, {"error": {"message": "denied"}}, "Check GEMINI_API_KEY"),
    (404, {"error": {"message": "model not found"}}, "GEMINI_CHAT_MODEL"),
    (429, {"error": {"message": "quota"}}, "quota or rate limit"),
    (503, {"error": {"message": "overloaded"}}, "temporarily unavailable"),
])
def test_gemini_errors_are_short_and_actionable(status, body, expect):
    text = gemini._describe_error(httpx.Response(status, json=body))
    assert text.startswith(f"{status}:") and expect in text and "{" not in text


def test_a_gemini_timeout_says_so(monkeypatch):
    monkeypatch.setattr(gemini, "_key", lambda: "k")
    monkeypatch.setattr(gemini.time, "sleep", lambda *_: None)

    def boom(*a, **k):
        raise httpx.ReadTimeout("slow")

    monkeypatch.setattr(gemini._client, "post", boom)
    with pytest.raises(gemini.GeminiError, match="timed out waiting for Gemini"):
        gemini._post("models/x:y", {}, attempts=2)


# ---- batch status and retry ----------------------------------------------------------------------------------------

@pytest.fixture()
def api(monkeypatch):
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


def _cands(Session, plan="Starter"):
    db, u, j = _seed(Session)
    u.plan = plan
    db.commit()
    mk = lambda i, st, remarks=None: Candidate(id=f"c{i}", user_id=u.id, client_id=u.client_id, job_id=j.id, name=f"N{i}", resume_filename=f"cv{i}.pdf",
                                             file_path=f"p/cv{i}.pdf", status="Pending", screening_status=st, remarks=remarks,
                                             screened_on=datetime.utcnow() if st == "completed" else None)
    db.add_all([mk(1, "completed"), mk(2, "failed", "Screening failed: Gemini request failed (400: API key not valid. Check GEMINI_API_KEY in backend/.env)"), mk(3, "processing")])
    db.commit()
    return {"Authorization": f"Bearer {create_access_token(u.id)}"}, u.id


def test_batch_status_lists_each_resume_with_the_failure_reason(api):
    client, Session = api
    headers, _ = _cands(Session)
    rows = client.get("/api/screening/batch?ids=c1,c2,c3,nope", headers=headers).json()
    assert [(r["candidate_id"], r["screening_status"]) for r in rows] == [("c1", "completed"), ("c2", "failed"), ("c3", "processing")]
    assert "GEMINI_API_KEY" in rows[1]["reason"] and rows[0]["reason"] is None


def test_batch_status_never_shows_another_users_resumes(api):
    client, Session = api
    _cands(Session)
    db = Session()
    other = User(client_id="CLI-2", name="O", email="o@x.com", hashed_password=hash_password("Passw0rd!x"), plan="Starter", email_verified=True)
    db.add(other)
    db.commit()
    headers = {"Authorization": f"Bearer {create_access_token(other.id)}"}
    assert client.get("/api/screening/batch?ids=c1,c2", headers=headers).json() == []


def test_retry_requeues_only_failed_resumes_and_leaves_completed_ones_alone(api, monkeypatch):
    client, Session = api
    headers, uid = _cands(Session)
    ran = []
    monkeypatch.setattr(screening, "_run_screening_batch", lambda ids: ran.extend(ids))
    r = client.post("/api/screening/retry", json={"candidate_ids": ["c1", "c2", "c3"]}, headers=headers)
    assert r.status_code == 200, r.text
    assert ran == ["c2"]  # c1 is completed and c3 is still running: neither is touched
    db = Session()
    assert {c.id: c.screening_status for c in db.query(Candidate)} == {"c1": "completed", "c2": "processing", "c3": "processing"}
    assert db.query(Candidate).count() == 3  # no duplicate candidates
    assert db.get(Candidate, "c2").remarks is None


def test_retry_with_nothing_failed_is_a_clear_400(api):
    client, Session = api
    headers, _ = _cands(Session)
    r = client.post("/api/screening/retry", json={"candidate_ids": ["c1", "c3"]}, headers=headers)
    assert r.status_code == 400 and "no failed resumes" in r.json()["detail"]


def test_retry_respects_the_monthly_allowance(api, monkeypatch):
    client, Session = api
    headers, uid = _cands(Session, plan="Starter")
    monkeypatch.setattr(screening, "usage_snapshot", lambda db, u: {"limit": 100, "used": 100, "pending": 0, "remaining": 0, "plan": "Starter"})
    monkeypatch.setattr(screening, "_run_screening_batch", lambda ids: None)
    r = client.post("/api/screening/retry", json={"candidate_ids": ["c2"]}, headers=headers)
    assert r.status_code == 403
    assert Session().get(Candidate, "c2").screening_status == "failed"  # unchanged
