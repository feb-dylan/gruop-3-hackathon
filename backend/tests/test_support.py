import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.support import detect_indicators

client = TestClient(app)


@pytest.fixture(autouse=True)
def _no_live_llm(monkeypatch):
    # Deterministic template path in tests, even if backend/.env has a real key.
    monkeypatch.setenv("LLM_API_KEY", "")

DEMO_EN = (
    "My husband keeps asking for my Facebook password. He checks everyone "
    "I talk to and demands that I share my live location whenever I go outside."
)
DEMO_MY = (
    "ကျွန်မ၏ ခင်ပွန်းက Facebook စကားဝှက်ကို အမြဲတောင်းနေပါတယ်။ "
    "ကျွန်မ စကားပြောသူ အားလုံးကို စစ်ဆေးပြီး အပြင်သွားတိုင်း တည်နေရာကို ပို့ခိုင်းပါတယ်။"
)


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_demo_scenario_detects_digital_and_control():
    indicators = detect_indicators(DEMO_EN, "en")
    assert "digital" in indicators
    assert "coercive_control" in indicators


def test_burmese_demo_scenario_detects_digital():
    indicators = detect_indicators(DEMO_MY, "my")
    assert "digital" in indicators


def test_chat_response_has_no_danger_score():
    response = client.post("/api/support/chat", json={"text": DEMO_EN, "language": "en"})
    assert response.status_code == 200
    body = response.json()
    assert body["indicators"]
    assert "danger" not in body["reply"].lower().replace("immediate danger", "")
    assert "score" not in body
    assert body["demo"] is True


def test_chat_returns_structured_assessment():
    response = client.post("/api/support/chat", json={"text": DEMO_EN, "language": "en"})
    assessment = response.json()["assessment"]
    types = [c["type"] for c in assessment["categories"]]
    assert "digital" in types
    digital = next(c for c in assessment["categories"] if c["type"] == "digital")
    assert digital["indicators"]
    assert digital["explanation"]


def test_assess_unsure_marks_other_possible():
    response = client.post(
        "/api/support/assess",
        json={
            "category": "digital",
            "answers": ["unsure", "no", "no", "no", "no", "no"],
            "language": "en",
        },
    )
    assessment = response.json()["assessment"]
    assert assessment["categories"] == []
    assert "digital" in assessment["other_possible_categories"]


def test_assess_yes_collects_question_as_indicator():
    response = client.post(
        "/api/support/assess",
        json={
            "category": "physical",
            "answers": ["yes", "no", "no", "no", "no", "no"],
            "language": "en",
        },
    )
    assessment = response.json()["assessment"]
    assert assessment["categories"][0]["type"] == "physical"
    assert "hit" in assessment["categories"][0]["indicators"][0].lower()


def test_chat_burmese_reply():
    response = client.post("/api/support/chat", json={"text": DEMO_MY, "language": "my"})
    assert response.status_code == 200
    assert response.json()["reply"]


def test_legal_search_returns_labelled_samples():
    response = client.get("/api/legal/search", params={"q": "digital abuse password"})
    assert response.status_code == 200
    hits = response.json()
    assert hits
    # Unified DB+KB search: every hit carries kind/source; demo sample
    # documents were deleted (2026-12-17), so no hit may be flagged demo.
    assert all("source_name" in hit and "demo" in hit for hit in hits)
    assert all(hit["kind"] in ("document", "knowledge") for hit in hits)
    assert not any(hit["demo"] for hit in hits)


def test_unified_rights_search_includes_burmese_kb():
    # Burmese team Laws.txt chunks are now Rights results too (kind=knowledge).
    response = client.get("/api/legal/search", params={"q": "စကားဝှက် အတင်းတောင်းခြင်း"})
    assert response.status_code == 200
    hits = response.json()
    kb_hits = [h for h in hits if h["kind"] == "knowledge"]
    assert kb_hits
    assert kb_hits[0]["source_name"] == "Laws.txt"
    assert kb_hits[0]["jurisdiction"] == "Myanmar"


def test_unified_rights_search_category_filter_includes_kb():
    response = client.get(
        "/api/legal/search", params={"q": "password location", "category": "digital_abuse"}
    )
    assert response.status_code == 200
    hits = response.json()
    assert hits
    assert all(h["category"] in ("digital_abuse", "digital") for h in hits)
    assert any(h["kind"] == "knowledge" for h in hits)


def test_help_data_lists_verified_contacts():
    response = client.get("/api/help")
    assert response.status_code == 200
    body = response.json()
    assert body["demo"] is False
    orgs = body["organisations"]
    assert orgs
    # Every listed contact states its verification basis and services.
    assert all(o["last_verified"] and o["services"] and o["phone"] for o in orgs)
    assert any(o["phone"] == "1566" for o in orgs)  # Myanmar GBV helpline
    assert any(o["region"].startswith("United") for o in orgs)  # international ones too
