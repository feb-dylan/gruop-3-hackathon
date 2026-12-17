"""Lazy voice-service loading for blind mode (MyETSI stack, copied/adapted).

Models are heavy (torch CPU + local weights). They load on FIRST use, never at
import/startup, so the text app runs fine without them: voice endpoints then
answer 503 voice_unavailable and the frontend falls back to typing/screen
reader. Recording audio itself is processed transiently and never stored.
"""

import importlib.util
import threading

from app.core.config import Settings

_lock = threading.Lock()
_settings = Settings()
_stt: dict[str, object] = {}
_tts: dict[str, object] = {}


class VoiceUnavailableError(RuntimeError):
    code = "voice_unavailable"


def _spec_ok(module: str) -> bool:
    return importlib.util.find_spec(module) is not None


def _dir_has(path, names: tuple[str, ...]) -> bool:
    try:
        return all((path / n).is_file() for n in names)
    except OSError:
        return False


def capabilities() -> dict[str, bool]:
    """Cheap availability check (no model loading): deps importable + files present."""
    s = _settings
    return {
        "asr_my": _spec_ok("torch") and _spec_ok("av") and _dir_has(s.asr_model_path, ("model.safetensors", "vocab.json", "cmvn.json")),
        "asr_en": _spec_ok("faster_whisper") and _spec_ok("av") and _dir_has(s.asr_en_model_path, ("model.bin", "config.json", "tokenizer.json")),
        "tts_my": _spec_ok("torch") and _spec_ok("safetensors") and _dir_has(s.tts_model_path, ("model_fp16.safetensors", "vocos.pt")),
        "tts_en": _spec_ok("piper") and any(s.tts_en_model_path.rglob("*.onnx")),
    }


def get_stt(language: str):
    key = "en" if language == "en" else "my"
    cached = _stt.get(key)
    if cached is not None:
        return cached
    with _lock:
        if key in _stt:
            return _stt[key]
        try:
            from app.services.speech_to_text import (
                SpeechToTextService,
                build_english_recognizer,
                build_recognizer,
            )

            recognizer = build_english_recognizer(_settings) if key == "en" else build_recognizer(_settings)
            service = SpeechToTextService(recognizer, _settings)
        except Exception as exc:
            raise VoiceUnavailableError(f"Speech recognition ({key}) is not available.") from exc
        _stt[key] = service
        return service


def get_tts(language: str):
    key = "en" if language == "en" else "my"
    cached = _tts.get(key)
    if cached is not None:
        return cached
    with _lock:
        if key in _tts:
            return _tts[key]
        try:
            from app.services.text_to_speech import (
                TextToSpeechService,
                build_english_synthesizer,
                build_synthesizer,
            )

            synthesizer = build_english_synthesizer(_settings) if key == "en" else build_synthesizer(_settings)
            service = TextToSpeechService(synthesizer, _settings)
        except Exception as exc:
            raise VoiceUnavailableError(f"Speech synthesis ({key}) is not available.") from exc
        _tts[key] = service
        return service
