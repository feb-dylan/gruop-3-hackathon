"""Optional LLM reply phrasing for AI Support chat (SEA-LION by default).

Design (same pattern as MyETSI's LLM adapter):
- Only the chat text the user typed is sent, plus detected indicator labels
  and knowledge-base excerpts for grounding. Journal/profile/checker data
  is NEVER sent. Audio is never sent.
- The deterministic safety layer (indicators, urgent flag, suggestions,
  template reply) always exists; the LLM only phrases the reply. Any LLM
  failure (no key, timeout, rate limit, bad response) falls back silently
  to the template reply, so chat never dies.
- Free-tier friendly: in-process limiter at 10 calls/min app-wide (the
  SEA-LION free limit), response cached by nothing — restraint by design.
- Privacy: prompts go to the configured provider (default SEA-LION free
  API). Their terms allow using inputs/outputs to improve services — only
  enable with a key when that trade-off is accepted.
"""

import os
import re
import threading
import time
import unicodedata
from pathlib import Path

import httpx

DEFAULT_BASE_URL = "https://api.sea-lion.ai/v1"
DEFAULT_MODEL = "aisingapore/Qwen-SEA-LION-v4.5-27B-IT"
_env_loaded = False
_rate_lock = threading.Lock()
_call_times: list[float] = []


class LLMError(RuntimeError):
    def __init__(self, code: str, message: str = ""):
        super().__init__(message or code)
        self.code = code


def _load_env_once() -> None:
    global _env_loaded
    if _env_loaded:
        return
    _env_loaded = True
    try:
        from dotenv import load_dotenv

        load_dotenv(Path(__file__).resolve().parent.parent / ".env")
    except Exception:
        pass  # env vars alone are fine


def _cfg() -> dict:
    _load_env_once()
    return {
        "api_key": os.environ.get("LLM_API_KEY", "").strip(),
        "base_url": os.environ.get("LLM_BASE_URL", DEFAULT_BASE_URL).rstrip("/"),
        "model": os.environ.get("LLM_MODEL", DEFAULT_MODEL).strip() or DEFAULT_MODEL,
        "timeout": float(os.environ.get("LLM_TIMEOUT_SECONDS", "60") or 60),
        "disable_thinking": os.environ.get("LLM_DISABLE_THINKING", "true").lower() != "false",
    }


def is_configured() -> bool:
    return bool(_cfg()["api_key"])


def _rate_limit_check() -> None:
    now = time.monotonic()
    with _rate_lock:
        while _call_times and _call_times[0] < now - 60:
            _call_times.pop(0)
        if len(_call_times) >= 10:
            raise LLMError("llm_rate_limited", "LLM rate limit reached.")
        _call_times.append(now)


_SYSTEM_EN = """You are HerShield's support assistant for women experiencing domestic or digital abuse.
Write in {language_name}, empathetically and without blame. 3-6 short spoken-style sentences, plain text only (no markdown, no lists, no links).

Hard rules:
- Never diagnose, label, or score danger. Never guarantee any situation is safe.
- Use the detected patterns and knowledge excerpts below only as context. When you use a fact from an excerpt, name its source file naturally (e.g. "your laws file says...").
- Never invent laws, section numbers, organisations, phone numbers, or services. NEVER provide phone numbers or hotline numbers under any circumstances — for contacts, point to Find Help instead. If the excerpts do not answer something specific, say so generally and point to Know Your Rights or Find Help.
- If the user may not be safe now, put a short safety message first (consider emergency services or a trusted person if safe to do so), then supportive next steps.
- Encourage a personal safety plan, private journal notes, and trusted support services when relevant. You are not a counsellor or lawyer: say legal questions need legal-aid advice.
- If the text is not a sensible question, kindly ask her to say it again or type it."""


def _chat_completion(messages: list[dict], cfg: dict) -> str:
    """One OpenAI-compatible chat completion. Raises LLMError with a code."""
    body: dict = {
        "model": cfg["model"],
        "messages": messages,
        "temperature": 0.4,
    }
    if cfg["disable_thinking"]:
        # SEA-LION v4.5 "thinks" in English by default, burning the token
        # budget and returning empty answers (verified in MyETSI).
        body["extra_body"] = {"chat_template_kwargs": {"enable_thinking": False}}
    try:
        response = httpx.post(
            f"{cfg['base_url']}/chat/completions",
            json=body,
            headers={
                "Authorization": f"Bearer {cfg['api_key']}",
                "Content-Type": "application/json",
            },
            timeout=cfg["timeout"],
        )
    except httpx.TimeoutException as exc:
        raise LLMError("llm_timeout", "LLM request timed out.") from exc
    except httpx.HTTPError as exc:
        raise LLMError("llm_unavailable", "LLM request failed.") from exc
    if response.status_code == 429:
        raise LLMError("llm_rate_limited", "LLM rate limited.")
    if response.status_code >= 400:
        # Truncated provider detail aids diagnosis (no secrets in error bodies).
        raise LLMError("llm_unavailable", f"LLM HTTP {response.status_code}: {response.text[:200]}")
    try:
        content = response.json()["choices"][0]["message"]["content"]
    except Exception as exc:
        raise LLMError("llm_bad_response", "Unexpected LLM response shape.") from exc
    if not isinstance(content, str) or not content.strip():
        raise LLMError("llm_bad_response", "Empty LLM reply.")
    return content


def _clean(text: str) -> str:
    text = re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL)
    # Safety scrub: LLMs sometimes invent hotline/phone numbers. Any sequence
    # of 8+ digits (allowing space/dot/dash separators) is removed; short
    # numbers like section numbers (375) and years (2013) are preserved.
    text = re.sub(r"(?<![\d])(\d[\s.-]?){7,}\d(?![\d])", "[number removed]", text)
    return unicodedata.normalize("NFC", text).strip()


def generate_reply(*, user_text: str, language: str, indicators: list[str], knowledge: list[dict]) -> str:
    """Phrase the reply with the configured LLM. Raises LLMError (caller falls back)."""
    cfg = _cfg()
    if not cfg["api_key"]:
        raise LLMError("llm_unavailable", "No LLM API key configured.")
    _rate_limit_check()

    from app.support import _LABELS

    lang = "my" if language == "my" else "en"
    labels = _LABELS[lang]
    pattern_lines = [labels.get(code, code) for code in indicators]
    excerpt_lines = []
    for hit in knowledge[:3]:
        excerpt_lines.append(f"- Source: {hit['source_file']} ({hit['heading']}): {hit['excerpt'][:500]}")

    system = _SYSTEM_EN.format(language_name="Burmese" if lang == "my" else "English")
    context = (
        f"Detected patterns (screening only, not a diagnosis): {'; '.join(pattern_lines) or 'none detected'}\n"
        f"Knowledge excerpts:\n{chr(10).join(excerpt_lines) or '- none'}"
    )
    # ONE system message only: SEA-LION/LiteLLM rejects a second system message
    # ("System message must be at the beginning", verified live 2026-12-17).
    messages = [
        {"role": "system", "content": f"{system}\n\nContext:\n{context}"},
        {"role": "user", "content": user_text},
    ]
    reply = _clean(_chat_completion(messages, cfg))
    if not reply:
        raise LLMError("llm_bad_response", "Empty LLM reply after cleanup.")
    return reply
