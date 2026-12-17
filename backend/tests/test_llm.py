import pytest
from fastapi.testclient import TestClient

from app import llm
from app.main import app

client = TestClient(app)


@pytest.fixture(autouse=True)
def _reset_rate_limit():
    llm._call_times.clear()
    yield
    llm._call_times.clear()


def test_not_configured_without_key(monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "")
    assert llm.is_configured() is False


def test_generate_reply_cleans_think_and_grounds(monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "test-key")
    captured = {}

    def fake(messages, cfg):
        captured["messages"] = messages
        return "<think>hidden reasoning</think> Thank you for telling me."

    monkeypatch.setattr(llm, "_chat_completion", fake)
    reply = llm.generate_reply(
        user_text="He hits me",
        language="en",
        indicators=["physical"],
        knowledge=[
            {
                "source_file": "Myanmar Penal Code 1860 (MLIS 2019) EN.txt",
                "heading": "Section 323",
                "category": "physical",
                "language": "en",
                "excerpt": "Whoever voluntarily causes hurt...",
                "score": 3.0,
            }
        ],
    )
    assert reply == "Thank you for telling me."
    joined = " ".join(m["content"] for m in captured["messages"])
    assert "Never diagnose" in joined
    assert "Myanmar Penal Code" in joined
    assert "He hits me" in joined


def test_rate_limit_after_ten_calls(monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "test-key")
    monkeypatch.setattr(llm, "_chat_completion", lambda messages, cfg: "ok")
    for _ in range(10):
        assert llm.generate_reply(user_text="hi", language="en", indicators=[], knowledge=[]) == "ok"
    with pytest.raises(llm.LLMError) as exc:
        llm.generate_reply(user_text="hi", language="en", indicators=[], knowledge=[])
    assert exc.value.code == "llm_rate_limited"


def test_chat_falls_back_to_template_on_llm_error(monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "test-key")

    def boom(messages, cfg):
        raise llm.LLMError("llm_timeout")

    monkeypatch.setattr(llm, "_chat_completion", boom)
    response = client.post(
        "/api/support/chat",
        json={"text": "My husband keeps asking for my Facebook password.", "language": "en"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["indicators"] == ["digital"]
    assert "Thank you for telling me" in body["reply"]


def test_chat_uses_llm_reply_when_ok(monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "test-key")
    monkeypatch.setattr(llm, "_chat_completion", lambda messages, cfg: "Custom LLM answer.")
    response = client.post("/api/support/chat", json={"text": "Hello", "language": "en"})
    assert response.status_code == 200
    assert response.json()["reply"] == "Custom LLM answer."


def test_clean_scrubs_invented_phone_numbers():
    cleaned = llm._clean("Call 800-799-7233 or 0991234567 now. See Section 375 (2013 law).")
    assert "800" not in cleaned
    assert "0991234567" not in cleaned
    assert "[number removed]" in cleaned
    assert "375" in cleaned  # section numbers preserved
    assert "2013" in cleaned
