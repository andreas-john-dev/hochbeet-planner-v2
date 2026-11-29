from collections.abc import AsyncIterator
from dataclasses import dataclass, field
from typing import Any

import pytest
from strands.tools.executors import SequentialToolExecutor

from bed_assistant import responder as module
from bed_assistant.auth import Caller
from bed_assistant.config import Settings
from bed_assistant.responder import (
    TOOL_LIMIT_MESSAGE,
    StrandsResponder,
    ToolCallLimit,
    ViewArgument,
    gateway_client,
)
from bed_assistant.suggest import SuggestionError

from .helpers import token

USER_TOKEN = token({"sub": "u-1", "cognito:groups": ["ai-testers"]})
USER = Caller("u-1", frozenset({"ai-testers"}), USER_TOKEN)


def caller(sub: str) -> Caller:
    return Caller(sub, frozenset(), token({"sub": sub}))


def settings(**env: str) -> Settings:
    return Settings.from_env({"MODEL_ID": "m", "QUOTA_TABLE": "t", **env})


@dataclass
class FakeGateway:
    """Stands in for the MCP client of the gateway; records how it was built and calls."""

    url: str
    token: str
    #: Gateway tools the model may see; None means all.
    tools: tuple[str, ...] | None = None
    calls: list[str] = field(default_factory=list)
    #: Accept-Language of the client: the language of the tools' texts.
    language: str = "de"
    #: Arguments of the evaluate_bed calls.
    arguments: list[dict[str, Any]] = field(default_factory=list)

    async def call_tool_async(self, _id: str, name: str, args: dict[str, Any]) -> dict[str, Any]:
        self.calls.append(name)
        if name == "garden___evaluate_bed":
            self.arguments.append(args)
        if name == "garden___get_bed":
            text = (
                '{"bed": {"widthCm": 200, "depthCm": 100, "mainRowDirection": "H"}, "plantings": '
                '[{"plant": "Tomate", "kind": "SINGLE", "x": 100, "y": 50, "from": "2026-05-04", '
                '"until": null, "area": {"x0": 70, "y0": 20, "x1": 130, "y1": 80}}]}'
            )
        else:
            text = '{"findings": [], "unknownCandidates": []}'
        return {"status": "success", "content": [{"text": text}]}


@dataclass
class FakeAgent:
    """Captures what the responder builds and streams like a Strands agent."""

    kwargs: dict[str, Any]
    chunks: list[Any] = field(default_factory=lambda: ["Im Beet ", "stehen Tomaten."])
    cleaned_up: bool = False
    cleanup_fails: bool = False

    async def stream_async(self, prompt: str) -> AsyncIterator[dict[str, Any]]:
        self.kwargs["prompt"] = prompt
        yield {"init_event_loop": True}
        for chunk in self.chunks:
            yield {"data": chunk} if isinstance(chunk, str) else chunk

    async def invoke_async(self, prompt: str, structured_output_model: Any) -> Any:
        self.kwargs.setdefault("prompts", []).append(prompt)
        answer = structured_output_model.model_validate(
            {
                "suggestions": [
                    {
                        "plantId": "01M49THV00QS1SEJEM64991JH5",
                        "kind": "SINGLE",
                        "x": 52,
                        "y": 40,
                        "startDate": "2026-05-06",
                        "reason": "Sonnig.",
                    }
                ],
                "summary": "Eine Tomate.",
            }
        )
        return type("Result", (), {"structured_output": answer})()

    def cleanup(self) -> None:
        self.cleaned_up = True
        if self.cleanup_fails:
            raise RuntimeError("Connection to the MCP server was closed")


@pytest.fixture
def agents(monkeypatch: pytest.MonkeyPatch) -> list[FakeAgent]:
    created: list[FakeAgent] = []

    def fake_agent(**kwargs: Any) -> FakeAgent:
        agent = FakeAgent(kwargs)
        created.append(agent)
        return agent

    monkeypatch.setattr(module, "Agent", fake_agent)
    return created


async def collect(chunks: AsyncIterator[str]) -> list[str]:
    return [chunk async for chunk in chunks]


async def test_uses_the_gateway_tools_with_the_callers_token(agents: list[FakeAgent]) -> None:
    responder = StrandsResponder(
        settings(GATEWAY_URL="https://gw.example/mcp", MAX_TOOL_CALLS="4"), FakeGateway
    )
    text = await collect(responder.stream("Was steht im Beet?", USER, None))
    assert text == ["Im Beet ", "stehen Tomaten."]
    [agent] = agents
    assert agent.kwargs["tools"] == [FakeGateway("https://gw.example/mcp", USER_TOKEN)]
    limit, view = agent.kwargs["hooks"]
    assert isinstance(limit, ToolCallLimit)
    assert limit.limit == 4
    # Without a view from the app: expert view, all tools, evaluate_bed with all rules.
    assert isinstance(view, ViewArgument)
    assert view.view == "EXPERT"
    assert agent.kwargs["tools"][0].tools is None
    assert agent.kwargs["prompt"] == "Was steht im Beet?"
    # One gateway call at a time: parallel calls closed the gateway session.
    assert isinstance(agent.kwargs["tool_executor"], SequentialToolExecutor)
    # The MCP session to the gateway is closed after every answer.
    assert agent.cleaned_up


async def test_a_new_agent_and_session_per_request(agents: list[FakeAgent]) -> None:
    responder = StrandsResponder(settings(GATEWAY_URL="https://gw.example/mcp"), FakeGateway)
    await collect(responder.stream("Erste", caller("a"), None))
    await collect(responder.stream("Zweite", caller("b"), None))
    tokens = [agent.kwargs["tools"][0].token for agent in agents]
    assert tokens == [token({"sub": "a"}), token({"sub": "b"})]


async def test_answers_without_tools_when_no_gateway_is_configured(
    agents: list[FakeAgent],
) -> None:
    responder = StrandsResponder(settings(), FakeGateway)
    await collect(responder.stream("Hallo", USER, None))
    assert agents[0].kwargs["tools"] == []


@dataclass
class FakeToolCall:
    tool_use: dict[str, Any] = field(default_factory=lambda: {"name": "garden___get_bed"})
    cancel_tool: bool | str = False


def test_refuses_tool_calls_beyond_the_limit() -> None:
    limit = ToolCallLimit(2)
    calls = [FakeToolCall() for _ in range(4)]
    for call in calls:
        limit.before_tool_call(call)  # type: ignore[arg-type]
    assert [c.cancel_tool for c in calls] == [False, False, TOOL_LIMIT_MESSAGE, TOOL_LIMIT_MESSAGE]


def test_evaluate_bed_always_checks_in_the_view_of_the_request() -> None:
    simple = ViewArgument("SIMPLE")
    left_out = FakeToolCall({"name": "garden___evaluate_bed", "input": {"bedId": "B"}})
    expert_by_model = FakeToolCall(
        {"name": "garden___evaluate_bed", "input": {"bedId": "B", "view": "EXPERT"}}
    )
    other = FakeToolCall({"name": "garden___get_bed", "input": {"bedId": "B"}})
    for call in (left_out, expert_by_model, other):
        simple.before_tool_call(call)  # type: ignore[arg-type]
    assert left_out.tool_use["input"] == {"bedId": "B", "view": "SIMPLE"}
    assert expert_by_model.tool_use["input"] == {"bedId": "B", "view": "SIMPLE"}
    assert other.tool_use["input"] == {"bedId": "B"}
    # In the expert view the model cannot narrow the check to the simple one either.
    by_model = FakeToolCall({"name": "garden___evaluate_bed", "input": {"view": "SIMPLE"}})
    ViewArgument("EXPERT").before_tool_call(by_model)  # type: ignore[arg-type]
    assert by_model.tool_use["input"] == {"view": "EXPERT"}


async def test_the_simple_view_answers_without_batches_and_suggests_for_this_week(
    agents: list[FakeAgent],
) -> None:
    responder = StrandsResponder(settings(GATEWAY_URL="https://gw.example/mcp"), FakeGateway)
    await collect(responder.stream("Was passt?", USER, None, "de", "SIMPLE"))
    result = await responder.suggest(
        "Was passt noch?", USER, "01J9ZQ3W8D6V2K5M7N8P9R0S1A", "de", "SIMPLE"
    )
    chat, suggestions = agents
    assert "Der User nutzt die einfache Ansicht" in chat.kwargs["system_prompt"]
    # No list_sowings in the simple view; evaluate_bed checks the spatial rules of the week.
    assert chat.kwargs["tools"][0].tools == ("list_beds", "get_bed", "find_plants", "evaluate_bed")
    assert chat.kwargs["hooks"][1].view == "SIMPLE"
    assert suggestions.kwargs["tools"][0].tools == ("find_plants",)
    assert "der Montag dieser Woche" in suggestions.kwargs["prompts"][0]
    [check] = suggestions.kwargs["tools"][0].arguments
    assert check["view"] == "SIMPLE"
    assert result.suggestions[0]["startDate"] == check["week"]


def test_the_structured_output_tool_does_not_count() -> None:
    limit = ToolCallLimit(1)
    gateway, structured = FakeToolCall(), FakeToolCall({"name": "SuggestionList"})
    for call in (gateway, structured):
        limit.before_tool_call(call)  # type: ignore[arg-type]
    assert (gateway.cancel_tool, structured.cancel_tool, limit.calls) == (False, False, 1)


async def test_text_after_a_tool_call_starts_a_new_paragraph(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    tool = {"current_tool_use": {"name": "garden___get_bed"}}

    def fake_agent(**kwargs: Any) -> FakeAgent:
        return FakeAgent(kwargs, chunks=[tool, "Ich schaue nach.", tool, "Im Beet stehen Tomaten."])

    monkeypatch.setattr(module, "Agent", fake_agent)
    responder = StrandsResponder(settings(GATEWAY_URL="https://gw.example/mcp"), FakeGateway)
    text = await collect(responder.stream("Was steht im Beet?", USER, None))
    assert "".join(text) == "Ich schaue nach.\n\nIm Beet stehen Tomaten."


async def test_suggestions_use_structured_output_and_check_with_the_gateway(
    agents: list[FakeAgent],
) -> None:
    responder = StrandsResponder(
        settings(GATEWAY_URL="https://gw.example/mcp", SUGGESTION_ROUNDS="2"), FakeGateway
    )
    result = await responder.suggest("Was passt noch?", USER, "01J9ZQ3W8D6V2K5M7N8P9R0S1A")
    # Corrected onto the grid and the Monday.
    assert result.suggestions[0] | {} == {
        "plantId": "01M49THV00QS1SEJEM64991JH5",
        "kind": "SINGLE",
        "x": 50,
        "y": 40,
        "startDate": "2026-05-04",
        "reason": "Sonnig.",
    }
    assert (result.warnings, result.summary, result.rounds) == ([], "Eine Tomate.", 1)
    [agent] = agents
    gateway = agent.kwargs["tools"][0]
    assert gateway.token == USER_TOKEN
    # The model only looks up plants; the bed is in the prompt, the check runs in code.
    assert gateway.tools == ("find_plants",)
    assert gateway.calls == ["garden___get_bed", "garden___evaluate_bed"]
    assert '"area":{"x0":70,"y0":20,"x1":130,"y1":80}' in agent.kwargs["prompts"][0]
    assert agent.cleaned_up


async def test_no_suggestions_without_gateway(agents: list[FakeAgent]) -> None:
    with pytest.raises(SuggestionError, match="nicht verfügbar"):
        await StrandsResponder(settings(), FakeGateway).suggest("?", USER, "B")


def test_the_gateway_client_sends_the_token_as_bearer(monkeypatch: pytest.MonkeyPatch) -> None:
    built: list[dict[str, Any]] = []

    def fake_client(**kwargs: Any) -> object:
        built.append(kwargs)
        return kwargs

    monkeypatch.setattr(module, "MCPClient", fake_client)
    gateway_client("https://gw.example/mcp", USER_TOKEN)
    gateway_client("https://gw.example/mcp", USER_TOKEN, ("find_plants",))
    gateway_client("https://gw.example/mcp", USER_TOKEN, language="en")
    # Accept-Language: the interceptor hands it to the tools as the language of their texts.
    headers = {"Authorization": f"Bearer {USER_TOKEN}", "Accept-Language": "de"}
    english = {"Authorization": f"Bearer {USER_TOKEN}", "Accept-Language": "en"}
    assert built == [
        {"url": "https://gw.example/mcp", "headers": headers, "tool_filters": None},
        # Suggestions: the model only sees find_plants.
        {
            "url": "https://gw.example/mcp",
            "headers": headers,
            "tool_filters": {"allowed": ["garden___find_plants"]},
        },
        {"url": "https://gw.example/mcp", "headers": english, "tool_filters": None},
    ]


async def test_answers_and_suggests_in_the_language_of_the_request(
    agents: list[FakeAgent],
) -> None:
    responder = StrandsResponder(settings(GATEWAY_URL="https://gw.example/mcp"), FakeGateway)
    await collect(responder.stream("Which warnings?", USER, None, "en"))
    await responder.suggest("What fits?", USER, "01J9ZQ3W8D6V2K5M7N8P9R0S1A", "en")
    await collect(responder.stream("Welche Warnungen?", USER, None))
    chat, suggestions, german = agents
    assert chat.kwargs["tools"][0].language == "en"
    assert "Die App ist auf Englisch" in chat.kwargs["system_prompt"]
    assert suggestions.kwargs["tools"][0].language == "en"
    assert "auf Englisch (britisch)" in suggestions.kwargs["prompts"][0]
    assert german.kwargs["tools"][0].language == "de"
    assert "Die App ist auf Deutsch" in german.kwargs["system_prompt"]


@dataclass
class FakeSessions:
    """Records which memory sessions the responder opens, instead of AgentCore Memory."""

    opened: list[tuple[str, str, str]] = field(default_factory=list)

    def __call__(self, settings: Settings, user_id: str, session_id: str) -> str:
        self.opened.append((settings.memory_id, user_id, session_id))
        return f"session:{user_id}:{session_id}"


async def test_continues_the_conversation_of_the_callers_own_session(
    agents: list[FakeAgent],
) -> None:
    sessions = FakeSessions()
    responder = StrandsResponder(
        settings(MEMORY_ID="mem-1", HISTORY_MESSAGES="12"), FakeGateway, session_factory=sessions
    )
    await collect(responder.stream("ja", caller("a"), "chat-1234"))
    await collect(responder.stream("ja", caller("b"), "chat-1234"))
    # The actor is always the caller from the token, so two users never share a conversation.
    assert sessions.opened == [("mem-1", "a", "chat-1234"), ("mem-1", "b", "chat-1234")]
    assert [a.kwargs["session_manager"] for a in agents] == [
        "session:a:chat-1234",
        "session:b:chat-1234",
    ]
    assert agents[0].kwargs["conversation_manager"].window_size == 12


async def test_no_memory_session_without_memory_or_a_valid_session_id(
    agents: list[FakeAgent],
) -> None:
    sessions = FakeSessions()
    without = StrandsResponder(settings(), FakeGateway, session_factory=sessions)
    await collect(without.stream("Hallo", USER, "chat-1234"))
    with_memory = StrandsResponder(settings(MEMORY_ID="m"), FakeGateway, session_factory=sessions)
    await collect(with_memory.stream("Hallo", USER, None))
    await collect(with_memory.stream("Hallo", USER, "../other user"))
    assert sessions.opened == []
    assert all("session_manager" not in a.kwargs for a in agents)


class FakeRecall:
    def __init__(self, fail: bool = False) -> None:
        self.fail = fail
        self.users: list[str] = []

    def preferences(self, user_id: str) -> list[dict[str, str]]:
        return []

    def recall(self, user_id: str, query: str) -> list[str]:
        self.users.append(user_id)
        if self.fail:
            raise RuntimeError("AgentCore down")
        return ["Mag keinen Fenchel."]

    def forget(self, user_id: str) -> tuple[int, int]:
        return 0, 0


async def test_suggestions_know_the_callers_preferences(agents: list[FakeAgent]) -> None:
    recall = FakeRecall()
    responder = StrandsResponder(
        settings(GATEWAY_URL="https://gw.example/mcp", MEMORY_ID="m"), FakeGateway, memory=recall
    )
    await responder.suggest("Was passt noch?", USER, "01J9ZQ3W8D6V2K5M7N8P9R0S1A")
    assert recall.users == ["u-1"]
    assert "- Mag keinen Fenchel." in agents[0].kwargs["prompts"][0]
    # Suggestion rounds are not stored as conversation.
    assert "session_manager" not in agents[0].kwargs


async def test_the_guardrail_sees_only_the_users_question(agents: list[FakeAgent]) -> None:
    recall = FakeRecall()
    responder = StrandsResponder(
        settings(GATEWAY_URL="https://gw.example/mcp", MEMORY_ID="m"),
        FakeGateway,
        memory=recall,
        session_factory=lambda *_: "session",
    )
    bed = "01J9ZQ3W8D6V2K5M7N8P9R0S1A"
    await collect(responder.stream("Was passt gut zu Chilis?", USER, "c" * 40, "de", "EXPERT", bed))
    [agent] = agents
    # The user message is the question as written; bed and preferences are system context.
    assert agent.kwargs["prompt"] == "Was passt gut zu Chilis?"
    assert f"Beet mit der ID {bed}" in agent.kwargs["system_prompt"]
    assert "  - Mag keinen Fenchel." in agent.kwargs["system_prompt"]
    assert recall.users == ["u-1"]


def test_guard_content_is_exactly_the_last_user_message() -> None:
    # What Strands sends to Bedrock for the chat model: only the last user message is guarded.
    responder = StrandsResponder(
        settings(GUARDRAIL_ID="g", GUARDRAIL_VERSION="3"), FakeGateway, guardrail=None
    )
    messages = [
        {"role": "user", "content": [{"text": "Was passt zu Tomaten?"}]},
        {"role": "assistant", "content": [{"text": "Basilikum."}]},
        {"role": "user", "content": [{"text": "Was passt gut zu Chilis?"}]},
    ]
    formatted = responder._model._format_bedrock_messages(messages)  # type: ignore[arg-type]
    guarded = [
        block["guardContent"]["text"]["text"]
        for message in formatted
        for block in message["content"]
        if "guardContent" in block
    ]
    assert guarded == ["Was passt gut zu Chilis?"]


async def test_suggestions_work_when_recalling_fails(agents: list[FakeAgent]) -> None:
    responder = StrandsResponder(
        settings(GATEWAY_URL="https://gw.example/mcp"), FakeGateway, memory=FakeRecall(fail=True)
    )
    result = await responder.suggest("Was passt noch?", USER, "01J9ZQ3W8D6V2K5M7N8P9R0S1A")
    assert result.summary == "Eine Tomate."
    assert "Vorlieben" not in agents[0].kwargs["prompts"][0]


async def test_an_observer_sees_each_agent_before_it_is_closed(agents: list[FakeAgent]) -> None:
    seen: list[tuple[str, bool]] = []
    responder = StrandsResponder(
        settings(GATEWAY_URL="https://gw.example/mcp"),
        FakeGateway,
        observe=lambda agent: seen.append(("seen", agent.cleaned_up)),  # type: ignore[attr-defined]
    )
    await collect(responder.stream("Hallo", USER, None))
    await responder.suggest("Was passt?", USER, "01J9ZQ3W8D6V2K5M7N8P9R0S1A")
    assert seen == [("seen", False), ("seen", False)]
    assert all(agent.cleaned_up for agent in agents)


async def test_a_broken_gateway_session_does_not_hide_the_suggestions(
    agents: list[FakeAgent], monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(FakeAgent, "cleanup_fails", True)
    responder = StrandsResponder(settings(GATEWAY_URL="https://gw.example/mcp"), FakeGateway)
    result = await responder.suggest("Was passt noch?", USER, "01J9ZQ3W8D6V2K5M7N8P9R0S1A")
    assert len(result.suggestions) == 1
    assert agents[0].cleaned_up
