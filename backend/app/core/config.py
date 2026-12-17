"""Minimal settings for the copied voice services (blind mode).

Adapted from MyETSI's Settings (which is pydantic-based there); HerShield
only needs attribute access with defaults. Model paths default to
backend/models/ (gitignored weights; see requirements-blind.txt), overridable
with the HERSHIELD_MODELS_DIR environment variable.
"""

import os
from dataclasses import dataclass, field
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
MODELS_DIR = Path(os.environ.get("HERSHIELD_MODELS_DIR", BACKEND_DIR / "models"))


@dataclass(frozen=True)
class Settings:
    # Audio limits (same conventions as MyETSI Phase 1/2)
    max_audio_seconds: int = 60
    silence_threshold_dbfs: float = -45.0
    normalize_audio: bool = True
    max_concurrent_transcriptions: int = 1
    max_concurrent_syntheses: int = 1

    # Burmese ASR (freococo/myanmar_asr, local CPU)
    asr_engine: str = "freococo"
    asr_model_path: Path = field(default=MODELS_DIR / "freococo-myanmar_asr")
    asr_num_threads: int = 2

    # English ASR (Whisper base.en via faster-whisper)
    asr_en_engine: str = "whisper"
    asr_en_model_path: Path = field(default=MODELS_DIR / "faster-whisper-base.en")
    asr_en_beam_size: int = 1

    # Burmese TTS (freococo/MyanmarTTS)
    tts_engine: str = "myanmartts"
    tts_model_path: Path = field(default=MODELS_DIR / "freococo-MyanmarTTS")
    tts_steps: int = 8
    tts_cfg: float = 3.0
    tts_length_scale: float = 1.15
    tts_num_threads: int = 2
    tts_output_sample_rate: int = 22050

    # English TTS (Piper en_US-ljspeech-medium)
    tts_en_engine: str = "piper"
    tts_en_model_path: Path = field(default=MODELS_DIR / "piper-en_US-ljspeech-medium")
    tts_en_length_scale: float = 1.15
