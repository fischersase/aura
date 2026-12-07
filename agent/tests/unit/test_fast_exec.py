"""Unit- und Contract-Tests für Guarded Fast-Exec (Stufe 0/1 mit GuardPlugin + PolicyEngine + Session)."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from google.adk.agents import LlmAgent
from google.adk.runners import Runner
from google.adk.sessions.in_memory_session_service import InMemorySessionService

from aura_agent.harness.audit import AuditLog
from aura_agent.harness.grants import GrantStore
from aura_agent.harness.guard import GuardPlugin
from aura_agent.harness.hooks import Hooks
from aura_agent.harness.tiers import Tier, aura_tool
from aura_agent.orchestrator.fast_exec import PlannedCall, run_fast_calls
from aura_agent.policy.engine import PolicyEngine
from aura_agent.runtime.context import CURRENT, TaskContext
from aura_agent.testing.fake_host import FakeHost
from aura_agent.testing.scripted_llm import ScriptedLlm


def _make_env(
    tmp_path: Path,
    *,
    permission_preset: str = "default",
    policy_toml: str = "",
    approve_decision: str = "once",
):
    called: list[dict[str, Any]] = []

    @aura_tool(Tier.T1, label=lambda a: f"Helligkeit {a.get('delta', a.get('level'))}")
    async def brightness(level: int | None = None, delta: int | None = None) -> dict[str, Any]:
        called.append({"level": level, "delta": delta})
        return {"percent": 80 if delta else (level or 60), "backend": "test", "verified": True}

    @aura_tool(
        lambda a: (Tier.T2, "trennt WLAN") if a.get("action") == "off" else (Tier.T0, ""),
        label=lambda a: f"WLAN {a.get('action', 'status')}",
    )
    async def wifi(action: str = "status") -> dict[str, Any]:
        called.append({"wifi": action})
        return {"enabled": action != "off", "verified": True}

    pfile = tmp_path / "policy.toml"
    if policy_toml:
        pfile.write_text(policy_toml, encoding="utf-8")
    policy = PolicyEngine(pfile)
    guard = GuardPlugin(
        policy,
        Hooks(tmp_path / "hooks.json"),
        GrantStore(tmp_path / "grants.json"),
        permission_preset=permission_preset,
    )
    runner = Runner(
        app_name="aura",
        agent=LlmAgent(name="aura", model=ScriptedLlm(["fallback"]), tools=[brightness, wifi]),
        session_service=InMemorySessionService(),
        plugins=[guard],
    )
    host = FakeHost(decisions=[approve_decision])
    audit = AuditLog(tmp_path / "audit")
    ctx = TaskContext(task_id="t1", chat_id="c1", host=host, audit=audit, home=str(tmp_path), request="test")
    return runner, host, ctx, called


async def test_fast_exec_runs_t1_immediately_and_persists_session(tmp_path: Path) -> None:
    runner, host, ctx, called = _make_env(tmp_path)
    token = CURRENT.set(ctx)
    try:
        res = await run_fast_calls(
            runner=runner,
            ctx=ctx,
            app_name="aura",
            user_id="local",
            session_id="c1",
            user_text="Helligkeit erhöhen",
            calls=[PlannedCall("brightness", {"delta": 15})],
            lang="de",
            route_tier="reflex",
        )
    finally:
        CURRENT.reset(token)

    assert res.handled is True
    assert "80 %" in res.text
    assert called == [{"level": None, "delta": 15}]
    assert host.approvals == []
    assert any(m == "task.text" for m, _ in host.events)
    assert any(m == "task.step" and p.get("state") == "ok" for m, p in host.events)
    # Session enthält nun User, FunctionCall, FunctionResponse und Antwort.
    sess = await runner.session_service.get_session(app_name="aura", user_id="local", session_id="c1")
    assert sess is not None
    assert len(sess.events) == 4


async def test_fast_exec_respects_t2_approval_and_deny(tmp_path: Path) -> None:
    runner, host, ctx, called = _make_env(tmp_path, approve_decision="deny")
    token = CURRENT.set(ctx)
    try:
        res = await run_fast_calls(
            runner=runner,
            ctx=ctx,
            app_name="aura",
            user_id="local",
            session_id="c1",
            user_text="WLAN aus",
            calls=[PlannedCall("wifi", {"action": "off"})],
            lang="de",
            route_tier="reflex",
        )
    finally:
        CURRENT.reset(token)

    assert res.handled is True
    assert len(host.approvals) == 1
    assert called == []  # nicht ausgeführt, weil Nutzer abgelehnt hat
    assert "NICHT ausgeführt" in res.text


async def test_fast_exec_respects_policy_deny_rule(tmp_path: Path) -> None:
    policy = '[[rule]]\ntool = "brightness"\ndecision = "deny"\n'
    runner, _host, ctx, called = _make_env(tmp_path, policy_toml=policy)
    token = CURRENT.set(ctx)
    try:
        res = await run_fast_calls(
            runner=runner,
            ctx=ctx,
            app_name="aura",
            user_id="local",
            session_id="c1",
            user_text="Helligkeit erhöhen",
            calls=[PlannedCall("brightness", {"delta": 15})],
            lang="de",
            route_tier="reflex",
        )
    finally:
        CURRENT.reset(token)

    assert res.handled is True
    assert called == []
    assert "gesperrt" in res.text
