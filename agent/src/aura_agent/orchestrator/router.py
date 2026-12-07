"""Stufe 2/3 Echtzeit-Komplexitäts-Router (< 2 ms).

Entscheidet sofort vor dem ersten LLM-Call, ob eine Anfrage:
- `fast`: sofort ohne Thinking-Overhead beantwortet werden kann (einfache Fragen, Wetter,
  einzelne App öffnen, Übersetzungen, kurze Konversation), ODER
- `reasoning`: tiefes Nachdenken / starkes Modell mit vollem Tool-Arsenal braucht
  (Multi-Step-Workflows, Recherche/Deal-Hunting, Browser-Automation, Coding, VPN,
  Dateisystem-Aufräumen, komplexe Fehleranalyse).
"""

from __future__ import annotations

import re
from dataclasses import dataclass

_INTERNAL_HINT = re.compile(r"\n\n\[(?:Sprachmodus|Hintergrundauftrag):.*$", re.DOTALL)

_REASONING_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    (
        "multi_step_workflow",
        re.compile(
            r"\b(?:und\s+dann|danach|anschließend|schritt\s+für\s+schritt|erst\s+.+\s+und\s+dann|"
            r"aufr[äa]um\w*|r[äa]um\w*\b.*\bauf|sortier\w*|organisier\w*|ausmist\w*|alle\s+dateien|batch|mehrere\s+schritte|"
            r"step\s+by\s+step|and\s+then|after\s+that|reorganize|clean\s+up)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "deep_research_deals",
        re.compile(
            r"\b(?:recherchier|tiefenrecherche|vergleich(?:e|en)?|günstigst|billigst|fl[üu]g(?:e|en)?|"
            r"deal-?hunt|schn[äa]ppchen|mydealz|reddit|preisvergleich|geheimtipp|reiseplan|"
            r"deep\s+research|compare|cheapest\s+flights?|best\s+deals?|itinerary)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "coding_or_debug",
        re.compile(
            r"(?:```|\b(?:programmier|implementier|refactor|debugg|architektur|algorithmus|"
            r"skript\s+schreib|python-?skript|bash-?skript|powershell-?skript|unit-?test|"
            r"stack\s*trace|traceback|kompilier|build\s+fehler|warum\s+funktioniert|"
            r"write\s+(?:a\s+)?(?:script|code|function)|fix\s+(?:the\s+)?bug|analyze\s+(?:this|the)\s+code)\b)",
            re.IGNORECASE,
        ),
    ),
    (
        "software_vpn_system",
        re.compile(
            r"\b(?:installier|deinstallier|einricht|konfigurier|vpn|docker|kubernetes|k8s|"
            r"firewall|ssh|systemd|registry|treiber|install|configure|setup|set\s+up)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "browser_or_gui_automation",
        re.compile(
            r"\b(?:im\s+browser|webseite\s+bedien|formular\s+ausf[üu]ll|einlogg|anmeld|"
            r"buch(?:e|en)|bestell(?:e|en)|warenkorb|klick(?:e|en)?\s+auf|drag|bearbeite\s+(?:das|ein)\s+foto|"
            r"fill\s+(?:out\s+)?(?:the\s+)?form|log\s*in|checkout|book\s+a|automate)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "analysis_planning",
        re.compile(
            r"\b(?:analysier|auswert|zusammenfass.*(?:pdf|dokument|bericht|datei)|"
            r"erstelle?\s+(?:einen?\s+)?(?:plan|konzept|strategie|präsentation|tabelle|bericht)|"
            r"pro\s+und\s+contra|vor-?\s*und\s*nachteile|strategi|"
            r"analyze|evaluate|create\s+a\s+(?:plan|report|strategy)|pros\s+and\s+cons)\b",
            re.IGNORECASE,
        ),
    ),
)


@dataclass(frozen=True)
class RouteDecision:
    tier: str  # "fast" | "reasoning"
    reason: str


def classify_complexity(
    text: str,
    *,
    has_images: bool = False,
    nano_hint: str | None = None,
) -> RouteDecision:
    """Klassifiziert eine Anfrage in < 2 ms in `fast` oder `reasoning`."""
    cleaned = _INTERNAL_HINT.sub("", text or "").strip()

    if nano_hint == "reasoning":
        return RouteDecision(tier="reasoning", reason="nano_escalate")

    if len(cleaned) > 260:
        return RouteDecision(tier="reasoning", reason="long_prompt")

    for reason, pattern in _REASONING_PATTERNS:
        if pattern.search(cleaned):
            return RouteDecision(tier="reasoning", reason=reason)

    if has_images and len(cleaned) > 80:
        return RouteDecision(tier="reasoning", reason="visual_task")

    return RouteDecision(tier="fast", reason="simple_request")
