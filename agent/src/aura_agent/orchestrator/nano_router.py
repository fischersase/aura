"""Stufe 1: Lokales On-Device Nano-SLM für natürliche Gerätebefehle (FunctionGemma 270M).

Vorbild: Android AICore + Gemini Nano / FunctionGemma.
- Ultrakompakter Prompt (~220 Tokens) + nur 8 lokale Geräte-Tools + `escalate`.
- Striktes Latenz-Budget (Standard 600 ms); bei Nicht-Verfügbarkeit gecachter 0-ms-Skip.
- Verdrängt bei Ollama-Hauptbetrieb niemals ein großes VRAM-Modell.
"""

from __future__ import annotations

import json
import logging
import time
from dataclasses import dataclass, field
from typing import Any

import httpx

from .fast_exec import PlannedCall

log = logging.getLogger(__name__)

NANO_SYSTEM_PROMPT = (
    "You are an ultra-fast on-device hardware command router. "
    "If the user wants to control local device settings (brightness, volume, mute, dark mode, "
    "night light, do not disturb, power saver, lock screen, sleep, media playback, bluetooth, wifi, audio device), "
    "call the matching tool(s) immediately (at most 2 tool calls). "
    "For ANY other request (questions, web search, files, coding, browser, apps, complex tasks), "
    "call escalate(tier='fast') for simple questions/tasks or escalate(tier='reasoning') for complex multi-step tasks."
)

# Minimale Tool-Schemata (nur lokale On-Device-Einstellungen + escalate).
NANO_TOOLS: list[dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "brightness",
            "description": "Get or set screen brightness (level 1-100 or relative delta like +20/-20).",
            "parameters": {
                "type": "object",
                "properties": {
                    "level": {"type": "integer"},
                    "delta": {"type": "integer"},
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "volume",
            "description": "Get or set system volume (level 0-100, delta +10/-10, or mute true/false).",
            "parameters": {
                "type": "object",
                "properties": {
                    "level": {"type": "integer"},
                    "delta": {"type": "integer"},
                    "mute": {"type": "boolean"},
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "dark_mode",
            "description": "Enable or disable OS dark mode.",
            "parameters": {
                "type": "object",
                "properties": {"on": {"type": "boolean"}},
                "required": ["on"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "device_mode",
            "description": "Control quick device modes: dnd, night_light, power_saver, lock_screen, sleep.",
            "parameters": {
                "type": "object",
                "properties": {
                    "feature": {
                        "type": "string",
                        "enum": ["dnd", "night_light", "power_saver", "lock_screen", "sleep"],
                    },
                    "on": {"type": "boolean"},
                    "profile": {"type": "string", "enum": ["power-saver", "balanced", "performance"]},
                },
                "required": ["feature"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "media_control",
            "description": "Control music/video playback: play, pause, toggle, next, previous, stop.",
            "parameters": {
                "type": "object",
                "properties": {
                    "action": {
                        "type": "string",
                        "enum": ["play", "pause", "toggle", "next", "previous", "stop"],
                    },
                    "player": {"type": "string"},
                },
                "required": ["action"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "bluetooth",
            "description": "Control Bluetooth: list, on, off, connect, disconnect.",
            "parameters": {
                "type": "object",
                "properties": {
                    "action": {"type": "string", "enum": ["list", "on", "off", "connect", "disconnect"]},
                    "device": {"type": "string"},
                },
                "required": ["action"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "wifi",
            "description": "Control Wi-Fi: status, list, on, off, connect, disconnect.",
            "parameters": {
                "type": "object",
                "properties": {
                    "action": {
                        "type": "string",
                        "enum": ["status", "list", "on", "off", "connect", "disconnect"],
                    },
                    "network": {"type": "string"},
                },
                "required": ["action"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "audio_device",
            "description": "List or switch audio output/input device (speakers, headphones, mic).",
            "parameters": {
                "type": "object",
                "properties": {
                    "action": {"type": "string", "enum": ["list", "set"]},
                    "device": {"type": "string"},
                    "kind": {"type": "string", "enum": ["output", "input"]},
                },
                "required": ["action"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "escalate",
            "description": "Escalate any non-device-setting request to the main model.",
            "parameters": {
                "type": "object",
                "properties": {
                    "tier": {"type": "string", "enum": ["fast", "reasoning"]},
                },
                "required": ["tier"],
            },
        },
    },
]

ALLOWED_NANO_TOOLS = {t["function"]["name"] for t in NANO_TOOLS} - {"escalate"}


@dataclass(frozen=True)
class NanoDecision:
    action: str  # "execute" | "escalate" | "skip"
    calls: list[PlannedCall] = field(default_factory=list)
    suggested_tier: str | None = None  # "fast" | "reasoning"


class NanoRouter:
    """Prüft lokal per FunctionGemma (Ollama), ob eine natürliche Anfrage ein Gerätebefehl ist."""

    def __init__(
        self,
        *,
        enabled: bool = True,
        ollama_url: str = "http://127.0.0.1:11434",
        model: str = "functiongemma",
        timeout_s: float = 0.6,
        transport: Any = None,
    ) -> None:
        self.enabled = enabled
        self.ollama_url = ollama_url.rstrip("/")
        self.model = model
        self.timeout_s = timeout_s
        self.transport = transport
        self._available: bool | None = None
        self._checked_at: float = 0.0
        self._check_ttl_s: float = 60.0

    async def is_available(self) -> bool:
        if not self.enabled or not self.model:
            return False
        now = time.monotonic()
        if self._available is not None and (now - self._checked_at) < self._check_ttl_s:
            return self._available
        self._checked_at = now
        try:
            async with httpx.AsyncClient(timeout=0.35, transport=self.transport) as client:
                r = await client.get(f"{self.ollama_url}/api/tags")
                if r.status_code != 200:
                    self._available = False
                    return False
                names = [str(m.get("name", "")) for m in (r.json().get("models") or [])]
                target = self.model.lower()
                self._available = any(
                    n.lower() == target or n.lower().startswith(f"{target}:") for n in names
                )
        except Exception:  # noqa: BLE001
            self._available = False
        return bool(self._available)

    async def route(self, text: str) -> NanoDecision:
        """Klassifiziert kurze natürliche Eingaben in <= 600 ms lokal via FunctionGemma."""
        if not self.enabled or not text or len(text) > 220 or "http://" in text or "https://" in text:
            return NanoDecision(action="skip")
        if not await self.is_available():
            return NanoDecision(action="skip")

        body = {
            "model": self.model,
            "stream": False,
            "think": False,
            "keep_alive": "30m",
            "options": {"num_ctx": 2048, "temperature": 0, "num_predict": 96},
            "messages": [
                {"role": "system", "content": NANO_SYSTEM_PROMPT},
                {"role": "user", "content": text},
            ],
            "tools": NANO_TOOLS,
        }
        try:
            timeout = httpx.Timeout(self.timeout_s, connect=0.25)
            async with httpx.AsyncClient(timeout=timeout, transport=self.transport) as client:
                res = await client.post(f"{self.ollama_url}/api/chat", json=body)
                if res.status_code != 200:
                    return NanoDecision(action="skip")
                data = res.json()
        except Exception:  # noqa: BLE001
            return NanoDecision(action="skip")

        raw_calls = (data.get("message") or {}).get("tool_calls") or []
        if not raw_calls:
            return NanoDecision(action="skip")

        planned: list[PlannedCall] = []
        for rc in raw_calls[:2]:
            fn = rc.get("function") or {}
            name = str(fn.get("name") or "")
            raw_args = fn.get("arguments") or {}
            if isinstance(raw_args, str):
                try:
                    raw_args = json.loads(raw_args)
                except ValueError:
                    raw_args = {}
            args = raw_args if isinstance(raw_args, dict) else {}
            if name == "escalate":
                tier = str(args.get("tier") or "fast")
                return NanoDecision(
                    action="escalate",
                    suggested_tier="reasoning" if tier == "reasoning" else "fast",
                )
            if name in ALLOWED_NANO_TOOLS:
                planned.append(PlannedCall(tool_name=name, args=args))
            else:
                return NanoDecision(action="skip")

        if planned:
            return NanoDecision(action="execute", calls=planned)
        return NanoDecision(action="skip")
