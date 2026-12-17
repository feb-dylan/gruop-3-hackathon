from fastapi.testclient import TestClient

from app.main import app
from app.utils.speech_text import prepare_for_speech
from app.voice import capabilities

client = TestClient(app)


def test_capabilities_shape():
    caps = client.get("/api/speech/capabilities").json()
    assert set(caps) == {"asr_my", "asr_en", "tts_my", "tts_en"}
    assert all(isinstance(v, bool) for v in caps.values())


def test_synthesize_unavailable_without_models_or_deps():
    caps = capabilities()
    r = client.post("/api/speech/synthesize", json={"text": "Hello", "language": "en"})
    if not caps["tts_en"]:
        assert r.status_code == 503
        assert r.json()["detail"]["code"] == "voice_unavailable"
    else:
        assert r.status_code == 200
        assert r.headers["content-type"].startswith("audio/wav")


def test_transcribe_empty_body_is_4xx_not_500():
    r = client.post("/api/speech/transcribe?language=my", content=b"", headers={"Content-Type": "audio/webm"})
    assert r.status_code in (415, 422, 503)


def test_burmese_speech_text_numbers():
    # Copied MyETSI speech-text prep: digit glyphs become spoken words.
    assert prepare_for_speech("စာမျက်နှာ ၂၃") == "စာမျက်နှာ နှစ်ဆယ့်သုံး"
    assert prepare_for_speech("English") == "အင်္ဂလိပ်"
