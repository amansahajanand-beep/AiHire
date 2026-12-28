"""Advanced Intelligence-only candidate details are redacted server-side when their entitlement is inactive."""
from datetime import datetime
from types import SimpleNamespace

from app.routers.screening import _apply_advanced_intelligence_locks, _scrambled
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
        summary="Executive summary stays.", growth_pattern="Promoted twice",
    )


def test_free_gets_locked_placeholders_even_if_an_addon_was_marked_active():
    out = _apply_advanced_intelligence_locks(_candidate(), _user("Free"), advanced_active=True)
    assert out.score == 72.0 and out.summary == "Executive summary stays."
    assert out.breakdown["skills"] == 85  # Free includes the 100-Point Evaluation
    original = _candidate()
    for field in ("strengths", "weaknesses", "interview_questions"):
        hidden, real = getattr(out, field), getattr(original, field)
        assert hidden == [_scrambled(x) for x in real] and hidden != real
        assert [len(x) for x in hidden] == [len(x) for x in real]
    assert out.growth_pattern == _scrambled("Promoted twice") != "Promoted twice"
    assert "AWS" not in out.weaknesses[0]
    assert out.risk is None and out.score_details is not None


def test_unknown_plan_counts_as_free_and_lists_are_handled():
    out = _apply_advanced_intelligence_locks([_candidate(), _candidate()], _user("Pro"), advanced_active=False)
    assert len(out) == 2 and all(c.risk is None for c in out)


def test_starter_addon_unlocks_all_advanced_intelligence_details():
    original = _candidate()
    out = _apply_advanced_intelligence_locks(original, _user("Starter"), advanced_active=True)
    assert out.breakdown["skills"] == 85 and out.score_details == original.score_details
    assert out.weaknesses == ["No AWS experience"] and out.risk == "High"
    assert out.interview_questions == ["Explain closures?"]
    assert out.strengths == ["Strong React"] and out.growth_pattern == "Promoted twice"


def test_starter_without_active_addon_gets_locked_sections():
    out = _apply_advanced_intelligence_locks(_candidate(), _user("Starter"), advanced_active=False)
    assert out.breakdown["skills"] == 85 and out.score_details is not None  # Starter includes the 100-Point Evaluation
    assert out.strengths == [_scrambled("Strong React")] and out.growth_pattern == _scrambled("Promoted twice")
    assert out.weaknesses == [_scrambled("No AWS experience")] and out.risk is None
    assert out.interview_questions == [_scrambled("Explain closures?")]
    assert out.score == 72.0 and out.summary == "Executive summary stays."


def test_growth_without_addon_keeps_evaluation_and_strengths_but_locks_the_rest():
    out = _apply_advanced_intelligence_locks(_candidate(), _user("Growth"), advanced_active=False)
    assert out.breakdown["skills"] == 85 and out.score_details is not None
    assert out.strengths == ["Strong React"]  # Growth includes Candidate Strengths
    assert out.growth_pattern == _scrambled("Promoted twice") and out.risk is None
    assert out.weaknesses == [_scrambled("No AWS experience")]
    assert out.interview_questions == [_scrambled("Explain closures?")]


def test_active_addon_preserves_findings_and_original_candidate():
    original = _candidate()
    out = _apply_advanced_intelligence_locks(original, _user("Enterprise"), advanced_active=True)
    assert out.breakdown["skills"] == 85 and out.weaknesses == ["No AWS experience"] and out.risk == "High"
    assert out.interview_questions == ["Explain closures?"]
    assert original.weaknesses == ["No AWS experience"]  # the cached object itself stays intact


def test_enterprise_without_addon_locks_strengths_and_career_but_keeps_evaluation():
    out = _apply_advanced_intelligence_locks(_candidate(), _user("Enterprise"), advanced_active=False)
    assert out.breakdown["skills"] == 85 and out.summary == "Executive summary stays."
    assert out.strengths == [_scrambled("Strong React")] and out.growth_pattern == _scrambled("Promoted twice")
    assert out.weaknesses == [_scrambled("No AWS experience")] and out.risk is None
    assert out.interview_questions == [_scrambled("Explain closures?")]
