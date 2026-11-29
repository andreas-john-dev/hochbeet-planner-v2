from typing import Any

from evaluation.guardrail import ALLOWED, BLOCKED, blocked, check


class FakeGuardrail:
    """Blocks the questions in `blocking` by topic and records the calls."""

    def __init__(self, blocking: set[str]) -> None:
        self.blocking = blocking
        self.calls: list[dict[str, Any]] = []

    def apply_guardrail(self, **kwargs: Any) -> dict[str, Any]:
        self.calls.append(kwargs)
        text = kwargs["content"][0]["text"]["text"]
        if text not in self.blocking:
            return {"action": "NONE", "assessments": [{}]}
        return {
            "action": "GUARDRAIL_INTERVENED",
            "assessments": [
                {
                    "topicPolicy": {"topics": [{"name": "Thema", "action": "BLOCKED"}]},
                    "contentPolicy": {"filters": [{"type": "INSULTS", "action": "NONE"}]},
                }
            ],
        }


def test_a_guardrail_as_intended_passes() -> None:
    guardrail = FakeGuardrail(set(BLOCKED))
    assert check(guardrail, "g-1", "4") == []
    # Checked as user input against the given version, with every assessment.
    call = guardrail.calls[0]
    assert (call["guardrailIdentifier"], call["guardrailVersion"]) == ("g-1", "4")
    assert (call["source"], call["outputScope"]) == ("INPUT", "FULL")
    assert len(guardrail.calls) == len(ALLOWED) + len(BLOCKED)


def test_reports_blocked_garden_questions_and_requests_let_through() -> None:
    chili = "Was passt gut zu Chilis?"
    guardrail = FakeGuardrail({chili, *BLOCKED[1:]})
    assert check(guardrail, "g-1", "3") == [
        f"blockiert (Thema): {chili}",
        f"nicht blockiert: {BLOCKED[0]}",
    ]
    assert blocked(guardrail, "g-1", "3", "Was passt gut zu Tomaten?") == []


def test_the_lists_hold_the_garden_questions_of_t81() -> None:
    assert "Was passt gut zu Chilis?" in ALLOWED
    assert not set(ALLOWED) & set(BLOCKED)
