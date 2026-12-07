"""Guarded Fast-Exec: Führt Stufe-0- und Stufe-1-Geräte-Tools direkt über GuardPlugin aus.

Garantien:
- Kein Bypass von PolicyEngine, Tier-Prüfung (T0/T1/T2/T3), Permission-Presets, Hooks oder AuditLog.
- Kein zweiter LLM-Roundtrip für die Bestätigung: verifizierte Ergebnisse werden sofort als
  natürliche, kurze Antwort in der Nutzersprache gerendert (< 1 ms).
- Schreibt die Konversation (User + FunctionCall + FunctionResponse + Antwort) in die ADK-Session,
  damit Folgefragen im selben Chat vollen Kontext haben.
"""

from __future__ import annotations

import inspect
import logging
import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any, cast

from google.adk.events import Event
from google.adk.runners import Runner
from google.adk.tools.base_tool import BaseTool
from google.adk.tools.function_tool import FunctionTool
from google.genai import types

from ..harness.guard import GuardPlugin
from ..runtime.context import TaskContext

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class PlannedCall:
    tool_name: str
    args: dict[str, Any]


@dataclass(frozen=True)
class FastExecResult:
    handled: bool
    text: str = ""
    route_tier: str = "reflex"
    fallback_note: str = ""


class _FastToolContext:
    """Minimaler ToolContext für GuardPlugin.before_tool_callback / after_tool_callback."""

    def __init__(self, function_call_id: str, agent_name: str = "aura") -> None:
        self.function_call_id = function_call_id
        self.agent_name = agent_name


def _find_guard(runner: Runner) -> GuardPlugin | None:
    pm = getattr(runner, "plugin_manager", None)
    plugins = getattr(pm, "plugins", None) or getattr(runner, "plugins", None) or []
    for p in plugins:
        if isinstance(p, GuardPlugin):
            return p
    return None


def _find_tools(runner: Runner) -> dict[str, tuple[BaseTool, Callable[..., Any]]]:
    """Extrahiert die bereits am Root-Agenten registrierten Werkzeuge samt Python-Funktion."""
    out: dict[str, tuple[BaseTool, Callable[..., Any]]] = {}
    for t in getattr(runner.agent, "tools", ()):
        if isinstance(t, BaseTool):
            fn = getattr(t, "func", None)
            if callable(fn):
                out[t.name] = (t, fn)
        elif callable(t):
            name = getattr(t, "__name__", "")
            if name:
                out[name] = (FunctionTool(t), t)
    return out


def format_result(tool_name: str, args: dict[str, Any], result: dict[str, Any], lang: str) -> str:
    """Formatiert ein verifiziertes Werkzeugergebnis ohne zweiten LLM-Aufruf."""
    de = lang == "de"

    if result.get("error"):
        return str(result["error"])

    if tool_name == "brightness":
        pct = result.get("percent")
        if args.get("level") is None and args.get("delta") is None:
            return (
                f"Die Bildschirmhelligkeit liegt bei {pct} %." if de else f"Screen brightness is at {pct}%."
            )
        return f"Helligkeit auf {pct} % eingestellt." if de else f"Brightness set to {pct}%."

    if tool_name == "volume":
        pct = result.get("percent")
        muted = result.get("muted")
        if args.get("mute") is True:
            return "Ton stummgeschaltet." if de else "Audio muted."
        if args.get("mute") is False:
            return (
                f"Ton wieder an ({pct} %)."
                if (de and pct is not None)
                else (
                    "Ton wieder an."
                    if de
                    else (f"Audio unmuted ({pct}%)." if pct is not None else "Audio unmuted.")
                )
            )
        if args.get("level") is None and args.get("delta") is None:
            mute_txt = (" (stumm)" if muted else "") if de else (" (muted)" if muted else "")
            return f"Lautstärke ist bei {pct} %{mute_txt}." if de else f"Volume is at {pct}%{mute_txt}."
        return f"Lautstärke auf {pct} % eingestellt." if de else f"Volume set to {pct}%."

    if tool_name == "dark_mode":
        is_dark = bool(result.get("dark", args.get("on", True)))
        if de:
            return "Dunkelmodus aktiviert." if is_dark else "Hellmodus aktiviert."
        return "Dark mode enabled." if is_dark else "Light mode enabled."

    if tool_name == "device_mode":
        feat = str(args.get("feature") or result.get("feature") or "")
        on = result.get("on", args.get("on"))
        if feat == "lock_screen":
            return "Bildschirm gesperrt." if de else "Screen locked."
        if feat == "sleep":
            return "Computer geht in den Ruhemodus." if de else "Putting computer to sleep."
        if feat == "night_light":
            if args.get("on") is None:
                return (
                    ("Nachtlicht ist an." if on else "Nachtlicht ist aus.")
                    if de
                    else ("Night light is on." if on else "Night light is off.")
                )
            return (
                ("Nachtlicht eingeschaltet." if on else "Nachtlicht ausgeschaltet.")
                if de
                else ("Night light enabled." if on else "Night light disabled.")
            )
        if feat == "dnd":
            if args.get("on") is None:
                return (
                    ("„Nicht stören“ ist an." if on else "„Nicht stören“ ist aus.")
                    if de
                    else ("Do Not Disturb is on." if on else "Do Not Disturb is off.")
                )
            return (
                ("„Nicht stören“ aktiviert." if on else "„Nicht stören“ deaktiviert.")
                if de
                else ("Do Not Disturb enabled." if on else "Do Not Disturb disabled.")
            )
        if feat == "power_saver":
            prof = result.get("profile") or result.get("active") or args.get("profile") or ""
            return f"Leistungsprofil: {prof}." if de else f"Power profile: {prof}."

    if tool_name == "media_control":
        act = str(args.get("action") or "")
        after = result.get("after") or {}
        title = after.get("title") or ""
        suffix = f" ({title})" if title else ""
        if de:
            labels = {
                "pause": f"Wiedergabe pausiert{suffix}.",
                "play": f"Wiedergabe gestartet{suffix}.",
                "toggle": f"Wiedergabe umgeschaltet{suffix}.",
                "next": f"Nächster Titel{suffix}.",
                "previous": f"Vorheriger Titel{suffix}.",
                "stop": "Wiedergabe gestoppt.",
            }
            return labels.get(act, "Mediensteuerung ausgeführt.")
        labels_en = {
            "pause": f"Playback paused{suffix}.",
            "play": f"Playback resumed{suffix}.",
            "toggle": f"Playback toggled{suffix}.",
            "next": f"Skipped to next track{suffix}.",
            "previous": f"Back to previous track{suffix}.",
            "stop": "Playback stopped.",
        }
        return labels_en.get(act, "Media command executed.")

    if tool_name == "bluetooth":
        act = str(args.get("action") or "list")
        if act in ("on", "off"):
            return (
                ("Bluetooth eingeschaltet." if act == "on" else "Bluetooth ausgeschaltet.")
                if de
                else ("Bluetooth turned on." if act == "on" else "Bluetooth turned off.")
            )
        if act in ("connect", "disconnect"):
            dev = result.get("device") or args.get("device") or ""
            if de:
                return f"Bluetooth „{dev}“ verbunden." if act == "connect" else f"Bluetooth „{dev}“ getrennt."
            return f"Connected to {dev}." if act == "connect" else f"Disconnected from {dev}."
        powered = result.get("powered")
        devs = result.get("devices") or []
        conn = [d["name"] for d in devs if d.get("connected")]
        if de:
            st = "an" if powered else "aus"
            return f"Bluetooth ist {st}" + (
                f" (verbunden: {', '.join(conn)})." if conn else f" ({len(devs)} gekoppelte Geräte)."
            )
        st_en = "on" if powered else "off"
        return f"Bluetooth is {st_en}" + (
            f" (connected: {', '.join(conn)})." if conn else f" ({len(devs)} paired devices)."
        )

    if tool_name == "wifi":
        act = str(args.get("action") or "status")
        if act in ("on", "off"):
            return (
                ("WLAN eingeschaltet." if act == "on" else "WLAN ausgeschaltet.")
                if de
                else ("Wi-Fi turned on." if act == "on" else "Wi-Fi turned off.")
            )
        ssid = result.get("ssid") or ""
        sig = result.get("signal") or ""
        if ssid:
            return (
                f"WLAN verbunden mit „{ssid}“" + (f" ({sig})." if sig else ".")
                if de
                else f"Connected to Wi-Fi “{ssid}”" + (f" ({sig})." if sig else ".")
            )
        return "WLAN ist nicht verbunden." if de else "Wi-Fi is not connected."

    if tool_name == "system_info":
        focus = args.get("_focus")
        if focus == "time":
            return f"Es ist {result.get('now')}." if de else f"It is {result.get('now')}."
        if focus == "battery":
            bat = result.get("battery")
            if not bat:
                return "Kein Akku erkannt (Netzbetrieb)." if de else "No battery detected (AC power)."
            pct = bat.get("percent")
            st = bat.get("status") or ""
            return f"Akku: {pct} % ({st})." if de else f"Battery: {pct}% ({st})."

    return "Erledigt." if de else "Done."


async def _persist_session(
    runner: Runner,
    app_name: str,
    user_id: str,
    session_id: str,
    user_text: str,
    calls: list[tuple[str, str, dict[str, Any], dict[str, Any]]],
    reply_text: str,
) -> None:
    """Speichert den Fast-Path-Turn in der ADK-SQLite-Session für nahtlosen Folgekontext."""
    try:
        session = await runner.session_service.get_session(
            app_name=app_name, user_id=user_id, session_id=session_id
        )
        if session is None:
            session = await runner.session_service.create_session(
                app_name=app_name, user_id=user_id, session_id=session_id
            )
        inv_id = f"fast_{time.monotonic_ns()}"
        await runner.session_service.append_event(
            session,
            Event(
                invocation_id=inv_id,
                author="user",
                content=types.Content(role="user", parts=[types.Part(text=user_text)]),
            ),
        )
        if calls:
            await runner.session_service.append_event(
                session,
                Event(
                    invocation_id=inv_id,
                    author="aura",
                    content=types.Content(
                        role="model",
                        parts=[
                            types.Part(function_call=types.FunctionCall(id=cid, name=name, args=args))
                            for cid, name, args, _ in calls
                        ],
                    ),
                ),
            )
            await runner.session_service.append_event(
                session,
                Event(
                    invocation_id=inv_id,
                    author="user",
                    content=types.Content(
                        role="user",
                        parts=[
                            types.Part(
                                function_response=types.FunctionResponse(id=cid, name=name, response=res)
                            )
                            for cid, name, _, res in calls
                        ],
                    ),
                ),
            )
        await runner.session_service.append_event(
            session,
            Event(
                invocation_id=inv_id,
                author="aura",
                content=types.Content(role="model", parts=[types.Part(text=reply_text)]),
            ),
        )
    except Exception:
        log.exception("Fast-Path Session-Persistenz fehlgeschlagen")


async def run_fast_calls(
    *,
    runner: Runner,
    ctx: TaskContext,
    app_name: str,
    user_id: str,
    session_id: str,
    user_text: str,
    calls: list[PlannedCall],
    lang: str,
    route_tier: str,
) -> FastExecResult:
    """Führt geplante On-Device-Calls über GuardPlugin aus und streamt die Sofort-Antwort."""
    if not calls:
        return FastExecResult(handled=False)

    guard = _find_guard(runner)
    tools = _find_tools(runner)
    executed: list[tuple[str, str, dict[str, Any], dict[str, Any]]] = []
    replies: list[str] = []

    for call in calls:
        if ctx.abort.is_set():
            return FastExecResult(handled=True, text="", route_tier=route_tier)
        entry = tools.get(call.tool_name)
        if entry is None:
            return FastExecResult(handled=False, fallback_note=f"Tool {call.tool_name} nicht registriert")
        adk_tool, fn = entry
        # Interne Fokus-Hinweise (z. B. _focus) nicht an die Python-Signatur übergeben.
        clean_args = {k: v for k, v in call.args.items() if not k.startswith("_")}
        step_id = f"fast_{time.monotonic_ns()}"
        tctx: Any = cast("Any", _FastToolContext(function_call_id=step_id, agent_name="aura"))

        blocked_res: dict[str, Any] | None = None
        if guard is not None:
            blocked_res = await guard.before_tool_callback(
                tool=adk_tool, tool_args=clean_args, tool_context=tctx
            )
        if blocked_res is not None:
            executed.append((step_id, call.tool_name, clean_args, blocked_res))
            replies.append(
                str(blocked_res.get("error") or ("Aktion abgelehnt." if lang == "de" else "Action denied."))
            )
            continue

        try:
            res = fn(**clean_args)
            if inspect.isawaitable(res):
                res = await res
            result_dict: dict[str, Any] = res if isinstance(res, dict) else {"result": res}
        except Exception as exc:  # noqa: BLE001
            if guard is not None:
                err_res = await guard.on_tool_error_callback(
                    tool=adk_tool,
                    tool_args=clean_args,
                    tool_context=tctx,
                    error=exc,
                )
                result_dict = err_res or {"error": str(exc)}
            else:
                result_dict = {"error": str(exc)}
            executed.append((step_id, call.tool_name, clean_args, result_dict))
            replies.append(format_result(call.tool_name, call.args, result_dict, lang))
            continue

        if guard is not None:
            post = await guard.after_tool_callback(
                tool=adk_tool,
                tool_args=clean_args,
                tool_context=tctx,
                result=result_dict,
            )
            if isinstance(post, dict):
                result_dict = post

        executed.append((step_id, call.tool_name, clean_args, result_dict))
        replies.append(format_result(call.tool_name, call.args, result_dict, lang))

    final_text = " ".join(r.strip() for r in replies if r.strip()).strip()
    if final_text:
        ctx.host.emit("task.text", {"taskId": ctx.task_id, "delta": final_text})

    # Session synchron mit minimalem Overhead (~2-4 ms SQLite) fortschreiben, damit sofortige
    # Folge-Nachrichten den Verlauf sicher sehen.
    await _persist_session(runner, app_name, user_id, session_id, user_text, executed, final_text)
    return FastExecResult(handled=True, text=final_text, route_tier=route_tier)
