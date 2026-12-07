"""Echtzeit-Orchestrator für AURA (Pixel-inspirierte 4-Stufen-Kaskade):

- Stufe 0 (`reflex`): Deterministischer On-Device-Reflex (< 2 ms, 0 Tokens) für Geräteeinstellungen.
- Stufe 1 (`nano`): Lokales Mini-SLM (FunctionGemma 270M) für natürliche Gerätebefehle ohne 2. LLM-Call.
- Stufe 2 (`fast`): Schnelles LLM ohne Thinking-Verzögerung für einfache Fragen & 1-Schritt-Tools.
- Stufe 3 (`reasoning`): Starkes Reasoning-Modell mit vollem Thinking & allen Spezialisten.
"""

from .fast_exec import FastExecResult, PlannedCall, run_fast_calls
from .nano_router import NanoDecision, NanoRouter
from .reflex import ReflexMatch, ReflexMemory, match_reflex
from .router import RouteDecision, classify_complexity

__all__ = [
    "FastExecResult",
    "NanoDecision",
    "NanoRouter",
    "PlannedCall",
    "ReflexMatch",
    "ReflexMemory",
    "RouteDecision",
    "classify_complexity",
    "match_reflex",
    "run_fast_calls",
]
