"""Unit-Tests für Stufe 0: Deterministischer On-Device-Reflex-Parser."""

from __future__ import annotations

import pytest

from aura_agent.orchestrator.reflex import ReflexMemory, match_reflex


@pytest.mark.parametrize(
    ("text", "expected_tool", "expected_args", "expected_lang"),
    [
        ("Helligkeit erhöhen", "brightness", {"delta": 15}, "de"),
        ("Mach den Bildschirm etwas dunkler", "brightness", {"delta": -10}, "de"),
        ("Helligkeit viel höher", "brightness", {"delta": 30}, "de"),
        ("Helligkeit auf 75%", "brightness", {"level": 75}, "de"),
        ("Helligkeit +20%", "brightness", {"delta": 20}, "de"),
        ("Increase brightness", "brightness", {"delta": 15}, "en"),
        ("Set brightness to 50%", "brightness", {"level": 50}, "en"),
        ("Wie hell ist der Bildschirm?", "brightness", {}, "de"),
        ("Lauter", "volume", {"delta": 10}, "de"),
        ("Etwas leiser bitte", "volume", {"delta": -5}, "de"),
        ("Lautstärke auf 40%", "volume", {"level": 40}, "de"),
        ("Stumm schalten", "volume", {"mute": True}, "de"),
        ("Ton wieder an", "volume", {"mute": False}, "de"),
        ("Mute", "volume", {"mute": True}, "en"),
        ("Unmute", "volume", {"mute": False}, "en"),
        ("Dunkelmodus an", "dark_mode", {"on": True}, "de"),
        ("Light mode", "dark_mode", {"on": False}, "en"),
        ("Nachtlicht einschalten", "device_mode", {"feature": "night_light", "on": True}, "de"),
        ("Turn off night light", "device_mode", {"feature": "night_light", "on": False}, "en"),
        ("Nicht stören an", "device_mode", {"feature": "dnd", "on": True}, "de"),
        ("Energiesparmodus an", "device_mode", {"feature": "power_saver", "on": True}, "de"),
        ("Performance Modus", "device_mode", {"feature": "power_saver", "profile": "performance"}, "de"),
        ("Bildschirm sperren", "device_mode", {"feature": "lock_screen"}, "de"),
        ("Ruhemodus", "device_mode", {"feature": "sleep"}, "de"),
        ("Pause", "media_control", {"action": "pause"}, "en"),
        ("Musik pausieren", "media_control", {"action": "pause"}, "de"),
        ("Nächster Song", "media_control", {"action": "next"}, "de"),
        ("Bluetooth an", "bluetooth", {"action": "on"}, "de"),
        ("Bluetooth mit Sony verbinden", "bluetooth", {"action": "connect", "device": "Sony"}, "de"),
        ("WLAN aus", "wifi", {"action": "off"}, "de"),
        ("Wie spät ist es?", "system_info", {"_focus": "time"}, "de"),
        ("Wie viel Akku habe ich?", "system_info", {"_focus": "battery"}, "de"),
    ],
)
def test_reflex_positive_matches(
    text: str, expected_tool: str, expected_args: dict, expected_lang: str
) -> None:
    m = match_reflex(text)
    assert m is not None, f"Kein Reflex-Treffer für: {text!r}"
    assert m.tool_name == expected_tool
    assert m.args == expected_args
    assert m.lang == expected_lang


def test_reflex_strips_voice_hint() -> None:
    m = match_reflex("Helligkeit erhöhen\n\n[Sprachmodus: Antworte in höchstens zwei Sätzen.]")
    assert m is not None
    assert m.tool_name == "brightness"
    assert m.args == {"delta": 15}


def test_reflex_followup_memory() -> None:
    mem = ReflexMemory(ttl_s=60.0)
    first = match_reflex("Helligkeit höher")
    assert first is not None
    mem.remember("chat-1", first)
    followup = match_reflex("noch mehr", last_match=mem.get("chat-1"))
    assert followup is not None
    assert followup.tool_name == "brightness"
    assert followup.args == {"delta": 15}


@pytest.mark.parametrize(
    "text",
    [
        "Mach die Helligkeit höher und suche mir günstige Flüge nach Japan",
        "Warum ist mein Bildschirm so dunkel?",
        "Erkläre mir wie Bluetooth funktioniert",
        "Öffne https://example.com und stelle die Lautstärke ein",
        "Schreib ein Python-Skript zum Ändern der Helligkeit",
        "Helligkeit auf 50% und dann Spotify öffnen",
    ],
)
def test_reflex_negative_no_false_positives(text: str) -> None:
    assert match_reflex(text) is None
