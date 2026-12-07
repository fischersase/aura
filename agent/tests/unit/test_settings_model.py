from aura_agent.models.adaptive_llm import AdaptiveLlm
from aura_agent.models.ollama_llm import OllamaLlm
from aura_agent.models.unconfigured import UnconfiguredLlm
from aura_agent.runtime.server import make_model
from aura_agent.runtime.settings import AgentSettings


def test_local_is_default():
    m = make_model(AgentSettings.from_params({"model": "gemma4:26b", "numCtx": 32768}))
    assert isinstance(m, AdaptiveLlm) and m.provider == "ollama"
    assert (
        isinstance(m.fast_llm, OllamaLlm)
        and m.fast_llm.num_ctx == 32768
        and m.fast_llm.model == "ollama/gemma4:26b"
    )
    single = make_model(
        AgentSettings.from_params({"model": "gemma4:26b", "numCtx": 32768, "orchestratorMode": "single"})
    )
    assert isinstance(single, OllamaLlm) and single.num_ctx == 32768 and single.model == "ollama/gemma4:26b"


def test_gemini_only_when_chosen_and_with_key():
    from google.adk.models.google_llm import Gemini

    m = make_model(
        AgentSettings.from_params(
            {"provider": "gemini", "geminiModel": "gemini-3.8-flash", "geminiApiKey": "k"}
        )
    )
    assert isinstance(m, AdaptiveLlm) and m.provider == "gemini"
    assert isinstance(m.fast_llm, Gemini) and m.fast_llm.model == "gemini-3.8-flash"
    single = make_model(
        AgentSettings.from_params(
            {
                "provider": "gemini",
                "geminiModel": "gemini-3.8-flash",
                "geminiApiKey": "k",
                "orchestratorMode": "single",
            }
        )
    )
    assert isinstance(single, Gemini) and single.model == "gemini-3.8-flash"
    # Without a key the agent still starts (memory page, system check); tasks then report the missing key.
    unconfigured = make_model(AgentSettings.from_params({"provider": "gemini"}))
    assert isinstance(unconfigured, UnconfiguredLlm)
    assert "kein API-Schlüssel" in unconfigured.reason


def test_api_key_is_not_in_repr():
    assert "geheim123" not in repr(
        AgentSettings.from_params({"provider": "gemini", "geminiApiKey": "geheim123"})
    )
