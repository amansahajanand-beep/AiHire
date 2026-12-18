"""JSON handling of Gemini replies: trailing-comma repair, structure checks, one bounded retry, and diagnostics.

Everything here uses synthetic replies. gemini._post is replaced, and the pooled HTTP client is made to fail loudly, so no
test can reach Gemini or any other network."""

import json
from datetime import date
from types import SimpleNamespace

import pytest

from app.rag import gemini, report

GOOD = {
    "candidate_summary": "Jane Roe is a backend engineer with five years of Python experience.",
    "strengths": ["Python", "APIs", "SQL"],
    "risk_flags": ["No significant risk identified from the profile."],
    "career_progression": "Developer, then senior developer.",
    "interview_questions": ["q1", "q2", "q3", "q4", "q5"],
    "ai_confidence": "High",
}
GOOD_TEXT = json.dumps(GOOD, indent=2)

# the shape seen in the real failure: a comma after the last item of a list (and an object)
TRAILING_COMMA_TEXT = (
    '{\n  "candidate_summary": "Jane Roe is a backend engineer.",\n'
    '  "strengths": [\n    "Python",\n    "APIs",\n  ],\n'
    '  "risk_flags": ["None"],\n  "career_progression": "Developer.",\n'
    '  "interview_questions": ["q1", "q2", "q3", "q4", "q5"],\n  "ai_confidence": "High",\n}'
)


def _reply(text: str, finish: str = "STOP", output_tokens: int = 360) -> dict:
    return {
        "candidates": [{"content": {"parts": [{"text": text}]}, "finishReason": finish}],
        "usageMetadata": {"promptTokenCount": 1000, "candidatesTokenCount": output_tokens},
    }


class FakeGemini:
    def __init__(self):
        self.replies: list = []
        self.bodies: list[dict] = []

    def post(self, path, body, timeout=90.0, attempts=4):
        self.bodies.append(body)
        item = self.replies.pop(0)
        if isinstance(item, Exception):
            raise item
        return item

    @property
    def calls(self) -> int:
        return len(self.bodies)

    def prompt_text(self, call: int) -> str:
        return self.bodies[call]["contents"][0]["parts"][-1]["text"]


@pytest.fixture()
def fake(monkeypatch):
    fk = FakeGemini()
    monkeypatch.setattr(gemini, "_post", fk.post)

    def no_network(*args, **kwargs):
        raise AssertionError("a test tried to reach the network")

    monkeypatch.setattr(gemini._client, "post", no_network)
    gemini.reset_usage()
    return fk


# ---- standard parsing -----------------------------------------------------------------------------------------------

def test_valid_json_is_parsed_without_repair_or_retry(fake):
    fake.replies = [_reply(GOOD_TEXT)]
    assert gemini.generate_json("prompt", schema=report._REPORT_SCHEMA) == GOOD
    assert fake.calls == 1
    assert "json_repaired" not in gemini.get_usage() and "json_retry" not in gemini.get_usage()


def test_fenced_reply_still_parses(fake):
    fake.replies = [_reply("```json\n" + GOOD_TEXT + "\n```")]
    assert gemini.generate_json("prompt") == GOOD and fake.calls == 1


def test_valid_json_is_never_altered_even_with_missing_fields(fake):
    partial = {"candidate_summary": "Only this."}
    fake.replies = [_reply(json.dumps(partial))]
    assert gemini.generate_json("prompt", schema=report._REPORT_SCHEMA) == partial  # nothing is added or checked here


# ---- trailing-comma repair ------------------------------------------------------------------------------------------

def test_trailing_commas_before_bracket_and_brace_are_repaired(fake):
    fake.replies = [_reply(TRAILING_COMMA_TEXT)]
    data = gemini.generate_json("prompt", schema=report._REPORT_SCHEMA)
    assert data["strengths"] == ["Python", "APIs"] and data["ai_confidence"] == "High"
    assert fake.calls == 1  # repaired, so no retry was needed
    assert gemini.get_usage()["json_repaired"] == 1


def test_repair_only_removes_the_comma(fake):
    fake.replies = [_reply(TRAILING_COMMA_TEXT)]
    repaired = gemini.generate_json("prompt")
    assert set(repaired) == {"candidate_summary", "strengths", "risk_flags", "career_progression", "interview_questions", "ai_confidence"}
    assert repaired["candidate_summary"] == "Jane Roe is a backend engineer."


def test_commas_inside_strings_are_never_touched(fake):
    text = '{"a": "x, ]", "b": "keep, }", "c": "say \\"hi, ]\\"", "list": [1, 2,],}'
    fake.replies = [_reply(text)]
    assert gemini.generate_json("prompt") == {"a": "x, ]", "b": "keep, }", "c": 'say "hi, ]"', "list": [1, 2]}


def test_strip_trailing_commas_leaves_valid_json_unchanged():
    text = json.dumps({"a": [1, 2, {"b": "c,]"}], "d": None})
    assert gemini._strip_trailing_commas(text) == text


# ---- structure checks on repaired replies ---------------------------------------------------------------------------

def test_repaired_reply_with_a_missing_field_is_rejected_not_filled_in(fake):
    broken = TRAILING_COMMA_TEXT.replace('  "ai_confidence": "High",\n', "")
    fake.replies = [_reply(broken), _reply(broken)]
    with pytest.raises(gemini.GeminiJSONError) as err:
        gemini.generate_json("prompt", schema=report._REPORT_SCHEMA)
    assert "missing fields: ai_confidence" in str(err.value)
    assert fake.calls == 2


def test_repaired_reply_with_a_wrong_type_is_rejected(fake):
    wrong = TRAILING_COMMA_TEXT.replace('"strengths": [\n    "Python",\n    "APIs",\n  ],', '"strengths": "Python, APIs",')
    fake.replies = [_reply(wrong), _reply(wrong)]
    with pytest.raises(gemini.GeminiJSONError) as err:
        gemini.generate_json("prompt", schema=report._REPORT_SCHEMA)
    assert "wrong type: strengths" in str(err.value)


def test_structure_problem_reports_field_names_only():
    assert gemini._structure_problem(GOOD, report._REPORT_SCHEMA) is None
    assert gemini._structure_problem([1], report._REPORT_SCHEMA) == "the JSON is not an object"
    assert gemini._structure_problem({}, report._REPORT_SCHEMA).startswith("missing fields: candidate_summary")
    assert gemini._structure_problem({**GOOD, "strengths": None}, report._REPORT_SCHEMA) == "fields of the wrong type: strengths"


# ---- the single bounded retry ---------------------------------------------------------------------------------------

def test_malformed_then_valid_makes_exactly_one_retry(fake):
    fake.replies = [_reply('{"candidate_summary": "cut", "strengths": ["a"'), _reply(GOOD_TEXT)]
    assert gemini.generate_json("the prompt", temperature=0) == GOOD
    assert fake.calls == 2
    assert gemini._JSON_RETRY_NOTE not in fake.prompt_text(0)
    assert fake.prompt_text(1).startswith("the prompt") and gemini._JSON_RETRY_NOTE in fake.prompt_text(1)
    assert fake.bodies[0]["generationConfig"]["temperature"] == 0
    assert fake.bodies[1]["generationConfig"]["temperature"] == 0.2  # not the same request again
    usage = gemini.get_usage()
    assert usage["json_retry"] == 1 and usage["json_retry_ok"] == 1


def test_the_retry_does_not_echo_the_bad_reply(fake):
    fake.replies = [_reply('{"candidate_summary": "Jane Roe SECRET-MARKER", "strengths": ['), _reply(GOOD_TEXT)]
    gemini.generate_json("prompt")
    assert "SECRET-MARKER" not in fake.prompt_text(1)


def test_malformed_twice_fails_after_exactly_two_requests(fake):
    bad = '{"candidate_summary": "Jane Roe is a backend engineer.", "strengths": ["a", "b"'
    fake.replies = [_reply(bad, output_tokens=360), _reply(bad, output_tokens=361), _reply(GOOD_TEXT)]
    with pytest.raises(gemini.GeminiJSONError) as err:
        gemini.generate_json("prompt")
    assert fake.calls == 2 and len(fake.replies) == 1  # the third reply was never asked for
    assert err.value.category and err.value.position is not None
    assert err.value.meta["finish_reason"] == "STOP" and err.value.meta["response_chars"] == len(bad)


def test_error_message_carries_diagnostics_but_no_reply_content(fake):
    bad = '{"candidate_summary": "Jane Roe, Acme Corp, jane@example.com", "strengths": ["a"'
    fake.replies = [_reply(bad), _reply(bad)]
    with pytest.raises(gemini.GeminiError) as err:
        gemini.generate_json("prompt")
    message = str(err.value)
    for private in ("Jane Roe", "Acme", "jane@example.com", "candidate_summary"):
        assert private not in message
    assert "invalid JSON after 2 attempts" in message and "finish reason STOP" in message
    assert f"{len(bad)} characters" in message and "360 output tokens" in message and "at character" in message


def test_cut_off_reply_is_reported_as_hitting_the_output_limit(fake):
    cut = '{"candidate_summary": "a long start'
    fake.replies = [_reply(cut, finish="MAX_TOKENS", output_tokens=8192), _reply(cut, finish="MAX_TOKENS", output_tokens=8192)]
    with pytest.raises(gemini.GeminiJSONError) as err:
        gemini.generate_json("prompt")
    assert "cut off at the output limit" in str(err.value) and err.value.meta["finish_reason"] == "MAX_TOKENS"
    assert err.value.meta["output_tokens"] == 8192


def test_a_json_array_is_not_accepted_as_a_reply(fake):
    fake.replies = [_reply("[1, 2, 3]"), _reply(GOOD_TEXT)]
    assert gemini.generate_json("prompt") == GOOD and fake.calls == 2


def test_api_errors_are_not_retried_as_json_problems(fake):
    # two calls is the pre-existing "fast request, then plain request" fallback inside _generate_ex; the JSON retry adds none
    err = gemini.GeminiError("Gemini request failed (429: quota)")
    fake.replies = [err, err, _reply(GOOD_TEXT)]
    with pytest.raises(gemini.GeminiError, match="429") as raised:
        gemini.generate_json("prompt")
    assert not isinstance(raised.value, gemini.GeminiJSONError)
    assert fake.calls == 2 and len(fake.replies) == 1


def test_json_error_is_still_a_gemini_error_so_existing_handlers_keep_working(fake):
    assert issubclass(gemini.GeminiJSONError, gemini.GeminiError)


def test_plain_text_generation_is_unchanged(fake):
    fake.replies = [_reply("Some transcribed text.")]
    assert gemini._generate([{"text": "x"}], None, json_mode=False) == "Some transcribed text."


# ---- the report step end to end (synthetic scores, mocked Gemini) -----------------------------------------------------

def _scores():
    evidence = [{"requirement": "Python", "score": 0.9, "evidence": "Five years of Python."}]
    return {
        "skills": 30, "experience": 22, "education": 10, "stability": 12, "total": 74, "recommendation": "Consider",
        "years_experience": 5.0, "stability_note": "Stable.", "skill_evidence": evidence,
        "experience_evidence": evidence, "education_evidence": evidence,
    }


def test_report_with_the_real_failure_shape_now_succeeds(fake):
    fake.replies = [_reply(TRAILING_COMMA_TEXT)]
    job = SimpleNamespace(title="Backend Developer", experience="3+ years")
    parsed_job = {"required_skills": ["Python"], "summary": "Build APIs."}
    out = report.generate_report(job, parsed_job, {"skills": ["Python"]}, _scores(), date(2026, 12, 14))
    assert out["candidate_summary"].startswith("Jane Roe") and out["strengths"] == ["Python", "APIs"]
    assert out["ai_confidence"] == "High" and len(out["interview_questions"]) == 5
    assert fake.calls == 1


def test_report_fails_clearly_when_the_reply_stays_unusable(fake):
    fake.replies = [_reply('{"candidate_summary": "x", '), _reply('{"candidate_summary": "x", ')]
    job = SimpleNamespace(title="Backend Developer", experience="3+ years")
    with pytest.raises(gemini.GeminiJSONError):
        report.generate_report(job, {"required_skills": []}, {}, _scores(), date(2026, 12, 14))
    assert fake.calls == 2
