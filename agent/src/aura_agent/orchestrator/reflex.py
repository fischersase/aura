"""Stufe 0: Deterministischer On-Device-Reflex-Parser (< 2 ms, 0 LLM-Tokens).

Erkennt eindeutige, einzelne Geräteeinstellungs- und Schnellbefehle auf Deutsch und Englisch,
inkl. kurzer Folge-Reflexe („noch heller“, „noch leiser“) pro Chat-Sitzung.
Alles Mehrdeutige, Mehrstufige oder Komplexe wird bewusst NICHT gematcht, damit es
an Stufe 1 (Nano-SLM) bzw. Stufe 2/3 (Fast/Reasoning-LLM) weitergeht.
"""

from __future__ import annotations

import re
import time
from dataclasses import dataclass
from typing import Any

# Interne Hinweise der Electron-App (Sprachmodus / Hintergrundauftrag) vor dem Matching abtrennen.
_INTERNAL_HINT = re.compile(r"\n\n\[(?:Sprachmodus|Hintergrundauftrag):.*$", re.DOTALL)

# Mehrstufige / zusammengesetzte Anfragen niemals im Reflex abfangen.
_COMPOUND_GUARD = re.compile(
    r"(?:https?://|```|\n|\bund\s+(?:dann|danach|anschließend|außerdem|such\w*|öffn\w*|schreib\w*|mach\w*|stell\w*|schalt\w*|zeig\w*|prüf\w*)\b"
    r"|\band\s+(?:then|also|open|search|check|set|turn|switch|show)\b"
    r"|\b(?:danach|außerdem|sowie|falls|sobald|während|obwohl|warum|wieso|erklär\w*|vergleich\w*|recherchier\w*)\b"
    r"|\b(?:after that|if |when |because|why |explain|compare|research)\b|[;])",
    re.IGNORECASE,
)

# Sprach-Erkennung (einfach & schnell): Englisch-Indikatoren vs. Deutsch-Default.
_EN_HINTS = re.compile(
    r"\b(?:brightness|volume|louder|quieter|softer|mute|unmute|turn\s+(?:on|off|up|down)|"
    r"increase|decrease|dim|dimmer|brighter|darker|dark\s+mode|light\s+mode|night\s+light|"
    r"do\s+not\s+disturb|dnd|power\s+saver|performance\s+mode|lock\s+(?:the\s+)?screen|"
    r"sleep|suspend|pause|resume|play|next\s+(?:song|track)|previous\s+(?:song|track)|skip|"
    r"wifi|wi-fi|battery|what\s+time|current\s+time|set|switch|enable|disable|connect|disconnect)\b",
    re.IGNORECASE,
)
_DE_HINTS = re.compile(
    r"\b(?:helligkeit|heller|dunkler|lautstärke|lauter|leiser|stumm|ton|dunkelmodus|"
    r"hellmodus|nachtlicht|blaulicht|nicht\s+stören|energiespar|bildschirm|sperr|"
    r"ruhemodus|musik|lied|nächst|vorherig|wlan|akku|batterie|wie\s+spät|uhrzeit|"
    r"mach|stell|schalt|erhöh|verringer|senk|bitte|etwas|bisschen|noch|aus|an|mit|verbind|trenn|modus)\b",
    re.IGNORECASE,
)

_PERCENT_RE = re.compile(r"(?:auf|to|at|=)?\s*(\d{1,3})\s*(?:%|prozent|percent)\b", re.IGNORECASE)
_SIGNED_NUM_RE = re.compile(r"([+-])\s*(\d{1,3})\s*(?:%|prozent|percent)?\b", re.IGNORECASE)
_BARE_NUM_RE = re.compile(r"\b(?:auf|to|at)\s+(\d{1,3})\b", re.IGNORECASE)

_STRONG_STEP = re.compile(
    r"\b(?:viel|deutlich|stark|sehr|ordentlich|much|way|a\s+lot|significantly)\b", re.IGNORECASE
)
_SMALL_STEP = re.compile(
    r"\b(?:etwas|bisschen|bißchen|leicht|minimal|wenig|slightly|a\s+bit|a\s+little)\b", re.IGNORECASE
)

_ON_RE = re.compile(
    r"\b(?:an|ein|einschalten|aktivieren|anschalten|anmachen|on|enable|activate|start)\b", re.IGNORECASE
)
_OFF_RE = re.compile(
    r"\b(?:aus|ausschalten|deaktivieren|ausmachen|abschalten|off|disable|deactivate|stop)\b", re.IGNORECASE
)
_QUERY_RE = re.compile(
    r"^(?:wie|was|ist|zeig|aktuell|status|check|what|how|is|show|get|current)\b", re.IGNORECASE
)


@dataclass(frozen=True)
class ReflexMatch:
    tool_name: str
    args: dict[str, Any]
    lang: str  # "de" | "en"


class ReflexMemory:
    """Merkt sich pro Chat den letzten Reflex-Kontext (60 s TTL) für Follow-ups wie „noch heller“."""

    def __init__(self, ttl_s: float = 60.0) -> None:
        self._ttl_s = ttl_s
        self._last: dict[str, tuple[float, ReflexMatch]] = {}

    def remember(self, chat_id: str, match: ReflexMatch) -> None:
        self._last[chat_id] = (time.monotonic(), match)

    def get(self, chat_id: str) -> ReflexMatch | None:
        entry = self._last.get(chat_id)
        if not entry:
            return None
        ts, match = entry
        if time.monotonic() - ts > self._ttl_s:
            self._last.pop(chat_id, None)
            return None
        return match


def detect_lang(text: str, default_lang: str = "Deutsch") -> str:
    en = len(_EN_HINTS.findall(text))
    de = len(_DE_HINTS.findall(text))
    if en > de:
        return "en"
    if de > en:
        return "de"
    return "de" if default_lang.lower().startswith(("de", "ger")) else "en"


def _step_amount(text: str, default: int, small: int, large: int) -> int:
    if _STRONG_STEP.search(text):
        return large
    if _SMALL_STEP.search(text):
        return small
    return default


def _extract_percent(text: str) -> int | None:
    m = _PERCENT_RE.search(text) or _BARE_NUM_RE.search(text)
    if m:
        return int(m.group(1))
    return None


def _extract_delta(text: str) -> int | None:
    m = _SIGNED_NUM_RE.search(text)
    if m:
        val = int(m.group(2))
        return val if m.group(1) == "+" else -val
    return None


def _strip_internal(text: str) -> str:
    return _INTERNAL_HINT.sub("", text or "").strip()


def match_reflex(
    text: str,
    *,
    default_lang: str = "Deutsch",
    last_match: ReflexMatch | None = None,
) -> ReflexMatch | None:
    """Prüft in < 2 ms, ob der Text ein eindeutiger On-Device-Reflex-Befehl ist."""
    cleaned = _strip_internal(text)
    if not cleaned or len(cleaned) > 140:
        return None
    if _COMPOUND_GUARD.search(cleaned):
        return None

    low = cleaned.lower().strip(" ?!.,;:")
    if not low:
        return None
    lang = detect_lang(cleaned, default_lang)

    # 1. Konversations-Follow-ups („noch mehr“, „noch ein bisschen“, „more“, „less“)
    if last_match is not None and last_match.tool_name in ("brightness", "volume"):
        if re.fullmatch(
            r"(?:noch\s+)?(?:etwas\s+|ein\s+bisschen\s+)?(?:mehr|höher|weiter|hoch|more|higher|up)", low
        ):
            step = _step_amount(low, 15 if last_match.tool_name == "brightness" else 10, 10, 25)
            return ReflexMatch(last_match.tool_name, {"delta": step}, lang)
        if re.fullmatch(
            r"(?:noch\s+)?(?:etwas\s+|ein\s+bisschen\s+)?(?:weniger|niedriger|runter|less|lower|down)", low
        ):
            step = _step_amount(low, 15 if last_match.tool_name == "brightness" else 10, 10, 25)
            return ReflexMatch(last_match.tool_name, {"delta": -step}, lang)

    # 2. Bildschirmhelligkeit (brightness)
    if re.search(
        r"\b(?:helligkeit|brightness|bildschirm\s*hell|display\s*hell|wie\s+hell|heller|dunkler|brighter|dimmer|dim\s+(?:the\s+)?screen)\b",
        low,
    ) and not re.search(r"\b(?:modus|mode|theme|design|nachtlicht|night\s*light)\b", low):
        if re.search(r"\b(?:max(?:imal)?|voll|100\s*%|full\s+brightness)\b", low):
            return ReflexMatch("brightness", {"level": 100}, lang)
        if re.search(r"\b(?:min(?:imal)?|ganz\s+dunkel|lowest)\b", low):
            return ReflexMatch("brightness", {"level": 10}, lang)
        delta = _extract_delta(low)
        if delta is not None:
            return ReflexMatch("brightness", {"delta": delta}, lang)
        pct = _extract_percent(low)
        if pct is not None and 0 <= pct <= 100:
            if re.search(r"\b(?:um|by)\s+\d", low):
                sign = (
                    -1
                    if re.search(
                        r"\b(?:dunkler|senk\w*|verringer\w*|runter|weniger|decrease|lower|dim|down)\b", low
                    )
                    else 1
                )
                return ReflexMatch("brightness", {"delta": sign * pct}, lang)
            return ReflexMatch("brightness", {"level": max(1, pct)}, lang)
        if re.search(
            r"\b(?:heller|erhöh\w*|höher|hoch|rauf|mehr|increase|raise|brighter|up|turn\s+up)\b", low
        ):
            return ReflexMatch("brightness", {"delta": _step_amount(low, 15, 10, 30)}, lang)
        if re.search(
            r"\b(?:dunkler|verringer\w*|senk\w*|runter|niedriger|weniger|dim|dimmer|decrease|lower|darker|down|turn\s+down)\b",
            low,
        ):
            return ReflexMatch("brightness", {"delta": -_step_amount(low, 15, 10, 30)}, lang)
        if _QUERY_RE.search(low) or re.fullmatch(r"(?:bildschirm)?helligkeit|brightness", low):
            return ReflexMatch("brightness", {}, lang)

    # 3. Lautstärke & Stummschaltung (volume)
    if re.search(
        r"\b(?:lautstärke|volume|lauter|leiser|louder|quieter|softer|stumm|mute|unmute|ton\s+(?:wieder\s+)?(?:aus|an|stumm|ein|leiser|lauter)|sound\s+(?:back\s+)?(?:off|on|up|down))\b",
        low,
    ):
        if re.search(
            r"\b(?:unmute|entstumm\w*|ton\s+(?:wieder\s+)?(?:an|ein)|sound\s+(?:back\s+)?on|nicht\s+mehr\s+stumm)\b",
            low,
        ):
            return ReflexMatch("volume", {"mute": False}, lang)
        if re.search(r"\b(?:stumm|mute|ton\s+aus|sound\s+off|lautlos)\b", low):
            return ReflexMatch("volume", {"mute": True}, lang)
        if re.search(r"\b(?:max(?:imal)?|voll|100\s*%|full\s+volume)\b", low):
            return ReflexMatch("volume", {"level": 100}, lang)
        delta = _extract_delta(low)
        if delta is not None:
            return ReflexMatch("volume", {"delta": delta}, lang)
        pct = _extract_percent(low)
        if pct is not None and 0 <= pct <= 150:
            if re.search(r"\b(?:um|by)\s+\d", low):
                sign = (
                    -1
                    if re.search(
                        r"\b(?:leiser|senk\w*|verringer\w*|runter|weniger|decrease|lower|quieter|down)\b", low
                    )
                    else 1
                )
                return ReflexMatch("volume", {"delta": sign * pct}, lang)
            return ReflexMatch("volume", {"level": pct}, lang)
        if re.search(r"\b(?:lauter|erhöh\w*|höher|hoch|rauf|mehr|louder|increase|raise|up|turn\s+up)\b", low):
            return ReflexMatch("volume", {"delta": _step_amount(low, 10, 5, 25)}, lang)
        if re.search(
            r"\b(?:leiser|verringer\w*|senk\w*|runter|niedriger|weniger|quieter|softer|decrease|lower|down|turn\s+down)\b",
            low,
        ):
            return ReflexMatch("volume", {"delta": -_step_amount(low, 10, 5, 25)}, lang)
        if _QUERY_RE.search(low) or re.fullmatch(r"lautstärke|volume", low):
            return ReflexMatch("volume", {}, lang)

    # 4. Dunkelmodus / Hellmodus (dark_mode)
    if re.search(
        r"\b(?:dunkelmodus|dark\s*mode|dunkles?\s+(?:design|theme)|hellmodus|light\s*mode|helles?\s+(?:design|theme))\b",
        low,
    ):
        if re.search(r"\b(?:hellmodus|light\s*mode|helles?\s+(?:design|theme))\b", low):
            return ReflexMatch("dark_mode", {"on": False}, lang)
        if _OFF_RE.search(low):
            return ReflexMatch("dark_mode", {"on": False}, lang)
        return ReflexMatch("dark_mode", {"on": True}, lang)

    # 5. Schnellmodi: Nachtlicht, Nicht stören, Energiesparmodus, Bildschirm sperren, Ruhemodus
    if re.search(r"\b(?:nachtlicht|night\s*light|blaulicht(?:filter)?|blue\s*light)\b", low):
        if _OFF_RE.search(low):
            return ReflexMatch("device_mode", {"feature": "night_light", "on": False}, lang)
        if _ON_RE.search(low):
            return ReflexMatch("device_mode", {"feature": "night_light", "on": True}, lang)
        if _QUERY_RE.search(low):
            return ReflexMatch("device_mode", {"feature": "night_light"}, lang)
        return ReflexMatch("device_mode", {"feature": "night_light", "on": True}, lang)

    if re.search(r"\b(?:nicht\s+stören|do\s+not\s+disturb|dnd|benachrichtigungen\s+(?:aus|an))\b", low):
        if re.search(r"\bbenachrichtigungen\s+aus\b", low):
            return ReflexMatch("device_mode", {"feature": "dnd", "on": True}, lang)
        if re.search(r"\bbenachrichtigungen\s+(?:an|ein)\b", low):
            return ReflexMatch("device_mode", {"feature": "dnd", "on": False}, lang)
        if _OFF_RE.search(low):
            return ReflexMatch("device_mode", {"feature": "dnd", "on": False}, lang)
        if _ON_RE.search(low):
            return ReflexMatch("device_mode", {"feature": "dnd", "on": True}, lang)
        if _QUERY_RE.search(low):
            return ReflexMatch("device_mode", {"feature": "dnd"}, lang)
        return ReflexMatch("device_mode", {"feature": "dnd", "on": True}, lang)

    if re.search(
        r"\b(?:energiespar(?:modus)?|stromspar(?:modus)?|power\s*saver|leistungsprofil|performance[\s-]*(?:mode|modus)|ausbalanciert|balanced[\s-]*(?:mode|modus))\b",
        low,
    ):
        if re.search(r"\b(?:performance|höchstleistung|volle\s+leistung)\b", low):
            return ReflexMatch("device_mode", {"feature": "power_saver", "profile": "performance"}, lang)
        if re.search(r"\b(?:balanced|ausbalanciert|normal)\b", low):
            return ReflexMatch("device_mode", {"feature": "power_saver", "profile": "balanced"}, lang)
        if _OFF_RE.search(low):
            return ReflexMatch("device_mode", {"feature": "power_saver", "on": False}, lang)
        if _ON_RE.search(low):
            return ReflexMatch("device_mode", {"feature": "power_saver", "on": True}, lang)
        if _QUERY_RE.search(low):
            return ReflexMatch("device_mode", {"feature": "power_saver"}, lang)
        return ReflexMatch("device_mode", {"feature": "power_saver", "on": True}, lang)

    if re.search(
        r"\b(?:bildschirm\s+sperren|pc\s+sperren|computer\s+sperren|sperr(?:e)?\s+(?:den\s+)?(?:bildschirm|pc|computer)|lock\s+(?:the\s+)?(?:screen|pc|computer))\b",
        low,
    ):
        return ReflexMatch("device_mode", {"feature": "lock_screen"}, lang)

    if re.search(r"\b(?:ruhemodus|standby|in\s+den\s+standby|sleep\s+(?:pc|computer|now)|suspend)\b", low):
        return ReflexMatch("device_mode", {"feature": "sleep"}, lang)

    # 6. Mediensteuerung (media_control)
    if re.fullmatch(
        r"(?:bitte\s+)?(?:musik\s+|video\s+|wiedergabe\s+)?(?:pausier(?:en|e)?|pause|stopp?|anhalt(?:en)?|pause\s+(?:music|video|playback))",
        low,
    ):
        return ReflexMatch("media_control", {"action": "pause"}, lang)
    if re.fullmatch(
        r"(?:bitte\s+)?(?:musik\s+|video\s+|wiedergabe\s+)?(?:weiter(?:spielen)?|fortsetzen|abspielen|play|resume(?:\s+music)?)",
        low,
    ):
        return ReflexMatch("media_control", {"action": "play"}, lang)
    if re.fullmatch(
        r"(?:bitte\s+)?(?:nächst(?:es|er)\s+(?:lied|song|titel|track)|skip(?:\s+song|\s+track)?|next\s+(?:song|track)|überspringen)",
        low,
    ):
        return ReflexMatch("media_control", {"action": "next"}, lang)
    if re.fullmatch(
        r"(?:bitte\s+)?(?:vorherig(?:es|er)\s+(?:lied|song|titel|track)|zurück|previous\s+(?:song|track)|prev(?:\s+track)?)",
        low,
    ):
        return ReflexMatch("media_control", {"action": "previous"}, lang)

    # 7. Bluetooth & WLAN (eindeutige Toggles / Status)
    if re.search(r"\bbluetooth\b", low):
        conn = re.search(
            r"\b(?:verbind(?:e|en)?|connect)\s+(?:mit\s+|to\s+)?(.+)$|\bmit\s+(.+?)\s+verbind(?:e|en)?\b",
            cleaned,
            re.IGNORECASE,
        )
        if conn:
            raw_dev = conn.group(1) or conn.group(2) or ""
            dev = re.sub(r"\b(?:bluetooth|bitte|please)\b", "", raw_dev, flags=re.IGNORECASE).strip(" ?!.")
            if dev and len(dev) <= 40:
                return ReflexMatch("bluetooth", {"action": "connect", "device": dev}, lang)
        disc = re.search(
            r"\b(?:trenn(?:e|en)?|disconnect)\s+(?:von\s+|from\s+)?(.+)$|\bvon\s+(.+?)\s+trenn(?:e|en)?\b",
            cleaned,
            re.IGNORECASE,
        )
        if disc:
            raw_dev = disc.group(1) or disc.group(2) or ""
            dev = re.sub(r"\b(?:bluetooth|bitte|please)\b", "", raw_dev, flags=re.IGNORECASE).strip(" ?!.")
            if dev and len(dev) <= 40:
                return ReflexMatch("bluetooth", {"action": "disconnect", "device": dev}, lang)
        if _OFF_RE.search(low):
            return ReflexMatch("bluetooth", {"action": "off"}, lang)
        if _ON_RE.search(low):
            return ReflexMatch("bluetooth", {"action": "on"}, lang)
        if _QUERY_RE.search(low) or re.fullmatch(r"bluetooth(?:\s+status|\s+geräte)?", low):
            return ReflexMatch("bluetooth", {"action": "list"}, lang)

    if re.search(r"\b(?:wlan|wi-?fi)\b", low):
        if _OFF_RE.search(low):
            return ReflexMatch("wifi", {"action": "off"}, lang)
        if _ON_RE.search(low):
            return ReflexMatch("wifi", {"action": "on"}, lang)
        if _QUERY_RE.search(low) or re.fullmatch(r"(?:wlan|wi-?fi)(?:\s+status)?", low):
            return ReflexMatch("wifi", {"action": "status"}, lang)

    # 8. Schnelle System-Abfragen (Uhrzeit / Akku)
    if (
        re.search(r"\b(?:wie\s+spät|welche\s+uhrzeit|uhrzeit|what\s+time\s+is\s+it|current\s+time)\b", low)
        and len(low) <= 40
    ):
        return ReflexMatch("system_info", {"_focus": "time"}, lang)
    if (
        re.search(
            r"\b(?:wie\s+viel\s+akku|akkustand|batterie(?:stand)?|battery\s+(?:level|status|percent))\b", low
        )
        and len(low) <= 45
    ):
        return ReflexMatch("system_info", {"_focus": "battery"}, lang)

    return None
