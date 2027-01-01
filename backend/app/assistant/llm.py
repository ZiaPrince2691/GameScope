"""One client for Groq and Ollama: both offer an OpenAI-style chat endpoint."""
import httpx

from . import config


class LLMError(Exception):
    pass


def complete(system: str, user: str, json_mode: bool = False) -> str:
    provider = config.get("LLM_PROVIDER", "groq")
    if provider == "groq":
        url, model = "https://api.groq.com/openai/v1", "openai/gpt-oss-20b"
        key = config.get("LLM_API_KEY")
        if not key:
            raise LLMError("LLM_API_KEY is not set on the backend.")
    elif provider == "ollama":
        url, model = config.get("OLLAMA_URL", "http://localhost:11434") + "/v1", "llama3.2"
        key = "ollama"
    else:
        raise LLMError(f"Unknown LLM_PROVIDER '{provider}'.")

    body = {
        "model": config.get("LLM_MODEL", model),
        "temperature": 0,
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
    }
    if json_mode:
        body["response_format"] = {"type": "json_object"}
    try:
        r = httpx.post(f"{url}/chat/completions", json=body,
                       headers={"Authorization": f"Bearer {key}"}, timeout=60)
        if r.status_code == 429:
            raise LLMError("The free usage limit was reached. Please try again later.")
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"]
    except (httpx.HTTPError, KeyError, ValueError) as error:
        raise LLMError(f"The language model could not be reached ({type(error).__name__}).") from error
