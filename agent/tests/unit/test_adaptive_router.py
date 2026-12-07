"""Unit-Tests für Stufe 1 (NanoRouter), Stufe 2/3 Komplexitäts-Router und AdaptiveLlm."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import httpx
from google.adk.models.llm_request import LlmRequest
from google.adk.models.llm_response import LlmResponse
from google.genai import types

from aura_agent.harness.audit import AuditLog
from aura_agent.models.adaptive_llm import AdaptiveLlm
from aura_agent.orchestrator.nano_router import NanoRouter
from aura_agent.orchestrator.router import classify_complexity
from aura_agent.runtime.context import CURRENT, TaskContext
from aura_agent.testing.fake_host import FakeHost


class _RecordingLlm:
    def __init__(self, name: str) -> None:
        self.model = name
        self.think: bool | None = False
        self.seen_requests: list[LlmRequest] = []
        self.seen_thinks: list[bool | None] = []

    async def generate_content_async(self, llm_request: LlmRequest, stream: bool = False):
        self.seen_requests.append(llm_request)
        self.seen_thinks.append(self.think)
        yield LlmResponse(
            content=types.Content(role="model", parts=[types.Part(text=f"from:{self.model}")]),
            turn_complete=True,
        )


def test_complexity_classifier_fast_vs_reasoning() -> None:
    assert classify_complexity("Wie wird das Wetter morgen?").tier == "fast"
    assert classify_complexity("Übersetze Hallo Welt auf Spanisch").tier == "fast"
    assert classify_complexity("Öffne Spotify").tier == "fast"

    assert (
        classify_complexity("Finde die günstigsten Flüge nach Japan im April mit allen Tricks").tier
        == "reasoning"
    )
    assert classify_complexity("Räum meinen Downloads-Ordner nach Dateitypen auf").tier == "reasoning"
    assert (
        classify_complexity("Installiere ein kostenloses VPN nach Spanien und teste es").tier == "reasoning"
    )
    assert classify_complexity("Schreib ein Python-Skript das CSV-Dateien zusammenführt").tier == "reasoning"
    assert classify_complexity("Kurze Frage", nano_hint="reasoning").tier == "reasoning"


async def test_adaptive_llm_gemini_routes_fast_vs_reasoning_and_escalates(tmp_path: Path) -> None:
    fast = _RecordingLlm("gemini-3.8-flash")
    reasoning = _RecordingLlm("gemini-2.5-pro")
    llm = AdaptiveLlm(
        model="adaptive/gemini-3.8-flash",
        provider="gemini",
        fast_llm=fast,
        reasoning_llm=reasoning,
        fast_model_name="gemini-3.8-flash",
        reasoning_model_name="gemini-2.5-pro",
    )
    ctx = TaskContext(
        task_id="t1",
        chat_id="c1",
        host=FakeHost(),
        audit=AuditLog(tmp_path / "audit"),
        home=str(tmp_path),
        route_tier="fast",
    )
    req = LlmRequest(contents=[types.Content(role="user", parts=[types.Part(text="Hallo")])])

    token = CURRENT.set(ctx)
    try:
        out_fast = [r async for r in llm.generate_content_async(req)]
        assert out_fast[0].content.parts[0].text == "from:gemini-3.8-flash"
        assert fast.seen_requests[0].config.thinking_config.thinking_level == types.ThinkingLevel.MINIMAL

        # Mid-Task-Eskalation nach einem Tool-Fehler -> wechselt automatisch auf Reasoning-Modell.
        ctx.tool_errors_in_row = 1
        out_esc = [r async for r in llm.generate_content_async(req)]
        assert out_esc[0].content.parts[0].text == "from:gemini-2.5-pro"
        assert ctx.route_tier == "reasoning"
    finally:
        CURRENT.reset(token)


async def test_adaptive_llm_ollama_toggles_think_without_model_swap(tmp_path: Path) -> None:
    single = _RecordingLlm("gemma4:26b")
    llm = AdaptiveLlm(
        model="adaptive/gemma4:26b",
        provider="ollama",
        fast_llm=single,
        reasoning_llm=single,
        fast_model_name="gemma4:26b",
        reasoning_model_name="gemma4:26b",
    )
    ctx = TaskContext(
        task_id="t1",
        chat_id="c1",
        host=FakeHost(),
        audit=AuditLog(tmp_path / "audit"),
        home=str(tmp_path),
        route_tier="fast",
    )
    req = LlmRequest(contents=[types.Content(role="user", parts=[types.Part(text="Hi")])])

    token = CURRENT.set(ctx)
    try:
        _ = [r async for r in llm.generate_content_async(req)]
        ctx.route_tier = "reasoning"
        _ = [r async for r in llm.generate_content_async(req)]
    finally:
        CURRENT.reset(token)

    assert single.seen_thinks == [False, True]


async def test_nano_router_executes_device_calls_and_escalates() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/api/tags":
            return httpx.Response(200, json={"models": [{"name": "functiongemma:latest"}]})
        payload: dict[str, Any] = json.loads(request.content.decode("utf-8"))
        user_msg = payload["messages"][-1]["content"]
        if "blendet" in user_msg:
            return httpx.Response(
                200,
                json={
                    "message": {
                        "tool_calls": [
                            {"function": {"name": "brightness", "arguments": {"delta": -25}}},
                            {
                                "function": {
                                    "name": "device_mode",
                                    "arguments": {"feature": "night_light", "on": True},
                                }
                            },
                        ]
                    }
                },
            )
        return httpx.Response(
            200,
            json={
                "message": {
                    "tool_calls": [{"function": {"name": "escalate", "arguments": {"tier": "reasoning"}}}]
                }
            },
        )

    router = NanoRouter(enabled=True, model="functiongemma", transport=httpx.MockTransport(handler))
    dec1 = await router.route("Mir blendet der Bildschirm total, mach dunkler und Blaulichtfilter an")
    assert dec1.action == "execute"
    assert len(dec1.calls) == 2
    assert dec1.calls[0].tool_name == "brightness"
    assert dec1.calls[1].tool_name == "device_mode"

    dec2 = await router.route("Vergleiche mir die drei besten Laptops unter 1500 Euro")
    assert dec2.action == "escalate"
    assert dec2.suggested_tier == "reasoning"
