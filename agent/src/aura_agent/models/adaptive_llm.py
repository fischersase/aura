"""Adaptives ADK-Modell: Schaltet pro Turn in Echtzeit zwischen `fast` und `reasoning`.

- Bei Gemini (Cloud):
  * `fast`: `fast_model` mit `ThinkingLevel.MINIMAL` (bzw. `thinking_budget=0` bei 2.5-Modellen)
    → sofortiger Stream-Start ohne mehrsekündige Denk-Pause.
  * `reasoning`: `reasoning_model` mit `ThinkingLevel.HIGH` (oder Pro-Modell)
    → maximale Qualität für komplexe Multi-Step-, Coding- und Recherche-Aufgaben.
- Bei Ollama (Lokal):
  * Hält exakt EIN Modell im VRAM (kein 70-s-Modellwechsel, ADR 0007), schaltet aber pro Turn
    dynamisch zwischen `think=False` (`fast`) und `think=True` (`reasoning`) um.
- Mid-Task-Eskalation:
  * Startet ein Task in `fast`, stößt aber auf einen Tool-Fehler, viele Schritte (>= 3) oder
    fremde/tainted Inhalte, eskaliert `AdaptiveLlm` automatisch auf `reasoning`.
"""

from __future__ import annotations

from collections.abc import AsyncGenerator
from typing import Any

from google.adk.models._capabilities import LlmCapabilities
from google.adk.models.base_llm import BaseLlm
from google.adk.models.llm_request import LlmRequest
from google.adk.models.llm_response import LlmResponse
from google.genai import types
from pydantic import Field

from ..runtime.context import current


def _is_gemini_25(model_name: str) -> bool:
    return "2.5" in (model_name or "")


def _apply_thinking(req: LlmRequest, model_name: str, tier: str) -> LlmRequest:
    """Setzt die passende ThinkingConfig für `fast` vs. `reasoning` auf einer Kopie der Request-Config."""
    cfg = req.config.model_copy(deep=False) if req.config else types.GenerateContentConfig()
    if tier == "fast":
        if _is_gemini_25(model_name):
            cfg.thinking_config = types.ThinkingConfig(thinking_budget=0)
        else:
            cfg.thinking_config = types.ThinkingConfig(thinking_level=types.ThinkingLevel.MINIMAL)
    else:
        if _is_gemini_25(model_name):
            # 2.5 Pro/Flash nutzen dynamisches Thinking, wenn kein Budget erzwungen ist.
            cfg.thinking_config = None
        else:
            cfg.thinking_config = types.ThinkingConfig(thinking_level=types.ThinkingLevel.HIGH)
    return req.model_copy(update={"config": cfg})


class AdaptiveLlm(BaseLlm):
    """ADK BaseLlm-Wrapper für dynamisches Fast- vs. Reasoning-Routing pro Turn."""

    provider: str = "gemini"
    fast_llm: Any = Field(default=None, exclude=True)
    reasoning_llm: Any = Field(default=None, exclude=True)
    fast_model_name: str = ""
    reasoning_model_name: str = ""

    @property
    def capabilities(self) -> LlmCapabilities:
        inner = self.fast_llm or self.reasoning_llm
        if inner is not None and hasattr(inner, "capabilities"):
            return inner.capabilities
        return LlmCapabilities()

    @classmethod
    def supported_models(cls) -> list[str]:
        return [r"adaptive/.*"]

    def _effective_tier(self) -> str:
        task = current()
        if task is None:
            return "fast"
        tier = getattr(task, "route_tier", "fast") or "fast"
        # Automatische Mid-Task-Eskalation bei Problemen oder komplexer Kettenausführung.
        if tier == "fast" and (task.tool_errors_in_row >= 1 or task.steps >= 3 or task.tainted):
            task.route_tier = "reasoning"
            return "reasoning"
        return tier

    async def generate_content_async(
        self, llm_request: LlmRequest, stream: bool = False
    ) -> AsyncGenerator[LlmResponse, None]:
        tier = self._effective_tier()

        if self.provider == "ollama":
            target = self.fast_llm or self.reasoning_llm
            if target is None:
                return
            # Dynamisches think-Umschalten auf demselben geladenen VRAM-Modell (kein Reload).
            prev_think = getattr(target, "think", False)
            try:
                target.think = tier == "reasoning"
                async for resp in target.generate_content_async(llm_request, stream=stream):
                    yield resp
            finally:
                target.think = prev_think
            return

        # Cloud (Gemini): Fast-Modell ohne Thinking vs. Reasoning-Modell mit vollem Thinking.
        if tier == "reasoning" and self.reasoning_llm is not None:
            target = self.reasoning_llm
            target_name = self.reasoning_model_name or getattr(target, "model", "")
        else:
            target = self.fast_llm or self.reasoning_llm
            target_name = self.fast_model_name or getattr(target, "model", "")
        if target is None:
            return

        routed_req = _apply_thinking(llm_request, target_name, tier)
        async for resp in target.generate_content_async(routed_req, stream=stream):
            yield resp
