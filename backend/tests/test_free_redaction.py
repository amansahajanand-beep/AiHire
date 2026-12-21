"""The Free plan gets no 100-Point Evaluation scores, Risk / Gap Flags or Interview Questions from the server (not just blurred)."""
from datetime import datetime
from types import SimpleNamespace

from app.routers.screening import _LOCKED_TEXT, _hide_locked_for_free
from app.schemas import CandidateOut


def _user(plan):
    owner = SimpleNamespace(plan=plan)
    return SimpleNamespace(workspace_plan_owner=owner)


def _candidate():
    return CandidateOut(
        id="c1", status="Recommended", screening_status="completed", created_at=datetime(2026, 12, 21),
        score=72.0, strengths=["Strong React"], weaknesses=["No AWS experience"], risk="High",
        breakdown={"skills": 85, "experience": 30, "education": 73, "stability": 100, "overall": 72},
        score_details={"skill_evidence": [{"requirement": "AWS"}]}, interview_questions=["Explain closures?"],
        summary="Executive summary stays.",
    )


def test_free_gets_locked_placeholders_not_the_real_findings():
    out = _hide_locked_for_free(_candidate(), _user("Free"))
    assert out.score == 72.0 and out.strengths == ["Strong React"] and out.summary == "Executive summary stays."
    assert out.breakdown == {"skills": 0, "experience": 0, "education": 0, "stability": 0}
    assert out.weaknesses == [_LOCKED_TEXT] * 3 and out.interview_questions == [_LOCKED_TEXT] * 3
    assert out.risk is None and out.score_details is None


def test_unknown_plan_counts_as_free_and_lists_are_handled():
    out = _hide_locked_for_free([_candidate(), _candidate()], _user("Pro"))
    assert len(out) == 2 and all(c.risk is None for c in out)


def test_paid_plans_get_everything_and_the_original_is_not_changed():
    original = _candidate()
    for plan in ("Starter", "Growth", "Enterprise"):
        out = _hide_locked_for_free(original, _user(plan))
        assert out.breakdown["skills"] == 85 and out.weaknesses == ["No AWS experience"] and out.risk == "High"
    _hide_locked_for_free(original, _user("Free"))
    assert original.weaknesses == ["No AWS experience"]  # the cached object itself stays intact
