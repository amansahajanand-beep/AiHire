"""AI job generation refuses empty, meaningless and off-topic prompts before any AI call, and still serves real ones.

Gemini is replaced by a fake throughout: nothing here reaches a real AI service or costs an API request.
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import job_prompt, models  # noqa: F401
from app.auth import create_access_token, hash_password
from app.config import get_settings
from app.database import Base, get_db
from app.models import User
from app.rag import gemini
from app.server import app

EMPTY = "Please enter a job description or job-related prompt."
INVALID = "Please enter a valid job-related prompt to generate a job post."

DETAILED = (
    "We are hiring a Senior Backend Engineer to build our payments platform. Responsibilities include designing REST "
    "APIs, reviewing code and mentoring juniors. Requirements: 6+ years of experience, strong Python and PostgreSQL, "
    "AWS exposure. Full-time, remote within India."
)
WITH_SKILLS = "Frontend developer, 3+ years experience, React, TypeScript and CSS, hybrid in Pune"


# ----------------------------------------------------------------------------------------- the check on its own

@pytest.mark.parametrize("prompt", ["", "   ", "\n\t  \n", None])
def test_empty_or_spaces_only_gets_the_empty_message(prompt):
    assert job_prompt.check(prompt) == EMPTY


@pytest.mark.parametrize("prompt", [
    "asdfgh",                        # random letters
    "qwerty uiop",
    "123456",                        # numbers only
    "!!!???",                        # symbols only
    "hello",                         # a greeting
    "Hello, how are you?",
    "Write a recipe for pizza",      # unrelated request
    "Tell me a joke",
    "What is the capital of France?",
    "Write a poem about the sea",
    "Tell me a joke about developers",   # a job word, but the request is a joke and nothing says hiring
])
def test_meaningless_or_unrelated_prompts_are_refused(prompt):
    assert job_prompt.check(prompt) == INVALID


@pytest.mark.parametrize("prompt", [
    "React Developer",                # short but meaningful
    "Senior Accountant",
    "react developer",
    "Data Analysts",                  # plural
    "Nurse",
    "pizza chef",
    "Hiring a driver for our Mumbai office",
    "Part-time barista, evenings",
    "I need to hire someone for sales",
    "Write a recipe-testing job description for a chef",   # off-topic word, but the hiring term keeps it
    DETAILED,
    WITH_SKILLS,
    "C++ programmer",
    "Node.js engineer",
])
def test_real_job_prompts_pass(prompt):
    assert job_prompt.check(prompt) is None


@pytest.mark.parametrize("prompt", ["सीनियर सॉफ्टवेयर इंजीनियर चाहिए", "需要一名高级软件工程师"])
def test_non_latin_text_is_not_misjudged_by_the_english_vocabulary(prompt):
    # An English word list cannot tell whether this is about a job, so it is passed on rather than wrongly refused.
    assert job_prompt.check(prompt) is None


def test_non_latin_symbols_only_is_still_refused():
    assert job_prompt.check("12345 !!!") == INVALID


# --------------------------------------------------------------------------------------- through the real endpoint

class FakeGemini:
    def __init__(self):
        self.calls = []

    def __call__(self, prompt, **kwargs):
        self.calls.append(prompt)
        return {
            "title": "Senior Backend Engineer", "department": "Engineering", "location": "Remote",
            "employmentType": "Full-time", "experience": "6+ years", "skills": "Python, PostgreSQL, AWS",
            "responsibilities": "- Design APIs", "qualifications": "- 6+ years", "description": "Build payments.",
        }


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
    db = Session()
    u = User(client_id="GEN-1", name="T", email="gen@x.com", hashed_password=hash_password("Passw0rd!x"), plan="Starter", email_verified=True)
    db.add(u)
    db.commit()
    headers = {"Authorization": f"Bearer {create_access_token(u.id)}"}
    db.close()
    fake = FakeGemini()
    monkeypatch.setattr(get_settings(), "gemini_api_key", "test-key")
    monkeypatch.setattr(gemini, "generate_json", fake)
    yield TestClient(app), headers, fake
    app.dependency_overrides.clear()


def _generate(client, headers, body):
    return client.post("/api/jobs/generate", json=body, headers=headers)


@pytest.mark.parametrize("body, message", [
    ({"prompt": ""}, EMPTY),
    ({"prompt": "      "}, EMPTY),
    ({}, EMPTY),                                  # prompt missing altogether
    ({"prompt": None}, EMPTY),
    ({"prompt": "asdfgh"}, INVALID),
    ({"prompt": "123456"}, INVALID),
    ({"prompt": "hello"}, INVALID),
    ({"prompt": "Hello, how are you?"}, INVALID),
    ({"prompt": "Write a recipe for pizza"}, INVALID),
])
def test_endpoint_refuses_invalid_prompts_and_never_calls_the_ai(env, body, message):
    client, headers, fake = env
    r = _generate(client, headers, body)
    assert r.status_code == 422
    assert r.json()["detail"] == message          # a plain string the page can show as it is
    assert fake.calls == []                       # no AI request was made


def test_invalid_prompt_is_refused_even_when_ai_is_not_configured(env, monkeypatch):
    client, headers, fake = env
    monkeypatch.setattr(get_settings(), "gemini_api_key", "")
    r = _generate(client, headers, {"prompt": "asdfgh"})
    assert r.status_code == 422 and r.json()["detail"] == INVALID    # validated first, not "AI not configured"
    assert fake.calls == []


@pytest.mark.parametrize("prompt", ["React Developer", "Senior Accountant", DETAILED, WITH_SKILLS])
def test_endpoint_still_generates_for_real_job_prompts(env, prompt):
    client, headers, fake = env
    r = _generate(client, headers, {"prompt": prompt})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["title"] == "Senior Backend Engineer" and body["employmentType"] == "Full-time"
    assert body["skills"] == "Python, PostgreSQL, AWS" and body["description"] == "Build payments."
    assert len(fake.calls) == 1 and prompt.strip() in fake.calls[0]


def test_surrounding_spaces_are_ignored_for_a_real_prompt(env):
    client, headers, fake = env
    assert _generate(client, headers, {"prompt": "   React Developer   "}).status_code == 200
    assert len(fake.calls) == 1


def test_valid_prompt_with_ai_not_configured_still_reports_that(env, monkeypatch):
    client, headers, fake = env
    monkeypatch.setattr(get_settings(), "gemini_api_key", "")
    r = _generate(client, headers, {"prompt": "React Developer"})
    assert r.status_code == 503 and fake.calls == []


def test_ai_failure_for_a_valid_prompt_is_still_a_502(env, monkeypatch):
    client, headers, fake = env

    def boom(*a, **k):
        raise gemini.GeminiError("down")

    monkeypatch.setattr(gemini, "generate_json", boom)
    assert _generate(client, headers, {"prompt": "React Developer"}).status_code == 502


def test_too_long_prompt_is_still_rejected(env):
    client, headers, fake = env
    r = _generate(client, headers, {"prompt": "React developer " * 200})   # 3,200 characters
    assert r.status_code == 422 and fake.calls == []


def test_login_is_still_required(env):
    client, headers, fake = env
    assert client.post("/api/jobs/generate", json={"prompt": "React Developer"}).status_code in (401, 403)
    assert fake.calls == []
