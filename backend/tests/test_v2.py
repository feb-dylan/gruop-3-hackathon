import uuid

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_legal_search_finds_constitution_and_draft_is_flagged():
    response = client.get("/api/legal/search", params={"q": "Constitution equality"})
    assert response.status_code == 200
    titles = [h["title_en"] for h in response.json()]
    assert any("Constitution" in t for t in titles)

    response = client.get("/api/legal/search", params={"category": "draft_law"})
    docs = response.json()
    assert docs and docs[0]["category"] == "draft_law"
    assert "DRAFT" in docs[0]["title_en"]


def test_legal_categories_and_document_detail():
    cats = client.get("/api/legal/categories").json()
    assert any(c["jurisdiction"] == "Myanmar" for c in cats)
    doc = client.get("/api/legal/documents/my-penal-code-1860").json()
    assert doc["jurisdiction"] == "Myanmar"
    assert doc["source_url"]
    assert doc["verified"] is False  # pending team verification, honestly flagged


def test_scenarios_are_illustrative():
    scenarios = client.get("/api/scenarios").json()
    assert len(scenarios) >= 5
    assert all(s["illustrative"] == 1 for s in scenarios)


def test_quiz_categories_questions_and_assess():
    quiz = client.get("/api/support/quiz", params={"language": "my"}).json()
    assert quiz["language"] == "my"
    assert len(quiz["categories"]) == 6
    assert all(len(v) == 6 for v in quiz["questions"].values())
    assert len(quiz["safety_questions"]) == 8

    result = client.post(
        "/api/support/assess", json={"category": "digital", "answers": ["yes", "no", "unsure", "skip", "no", "no"]}
    ).json()
    assert result["indicators"] == ["digital"]
    assert "digital-safety" in result["next_steps"]

    result = client.post(
        "/api/support/assess", json={"category": "physical", "answers": ["no", "no", "unsure", "skip", "no", "no"]}
    ).json()
    assert result["indicators"] == []


def test_safety_check_gate():
    safe = client.post(
        "/api/support/safety-check",
        json={"answers": ["yes", "no", "no", "no", "no", "yes", "yes", "yes"]},
    ).json()
    assert safe["safe_to_continue"] is True
    assert safe["messages"] == []

    blocked = client.post(
        "/api/support/safety-check",
        json={"answers": ["yes", "yes", "yes", "no", "no", "yes", "no", "no"]},
    ).json()
    assert blocked["safe_to_continue"] is False
    assert blocked["urgent"] is True
    assert "person_nearby" in blocked["messages"]
    assert "death_threat_or_weapon" in blocked["messages"]
    assert "no_trusted_person" in blocked["notes"]

    skipped = client.post("/api/support/safety-check", json={"answers": ["skip"] * 8}).json()
    assert "not_safe_now" in skipped["messages"]


def test_scenario_cards_cover_all_categories():
    cards = client.get("/api/support/scenario-cards", params={"language": "my"}).json()["cards"]
    assert len(cards) == 17  # 3 per abuse (physical/emotional/sexual/economic/digital) + 2 coercive
    assert {c["category"] for c in cards} == {
        "physical", "emotional", "sexual", "economic", "digital", "coercive_control"
    }


def test_triage_merges_story_scenarios_and_checker():
    story = client.post(
        "/api/support/triage",
        json={
            "text": "My husband keeps asking for my Facebook password and checks everyone I talk to.",
            "scenario_ids": ["physical-hits"],
            "checker": {"password_shared": True, "location_forced": False},
            "language": "en",
        },
    ).json()
    assert "digital" in story["indicators"]
    assert "physical" in story["indicators"]
    assert story["followup"] is not None
    assert story["next_steps"]

    known = client.post(
        "/api/support/triage",
        json={"known_categories": ["digital", "physical"], "language": "en"},
    ).json()
    assert set(known["indicators"]) == {"digital", "physical"}


def test_safe_plan_ordering_and_cap():
    plan = client.post(
        "/api/support/plan",
        json={
            "indicators": ["physical", "sexual", "digital", "coercive_control", "emotional", "economic"],
            "safety_messages": ["person_nearby"],
            "checker": {"password_shared": True, "location_forced": True, "safe_device": False},
            "language": "en",
        },
    ).json()
    ids = [s["id"] for s in plan["steps"]]
    assert ids[0] == "immediate_safety"
    assert ids[-1] == "send_case"
    assert len(ids) <= 6
    assert "medical_care" in ids
    assert "safer_device" in ids

    empty = client.post(
        "/api/support/plan", json={"indicators": [], "language": "my"}
    ).json()
    assert [s["id"] for s in empty["steps"]] == ["legal_info", "send_case"]


def test_auth_register_profile_login_logout():
    username = f"user_{uuid.uuid4().hex[:8]}"
    r = client.post("/api/auth/register", json={"username": username, "password": "correct-horse-1"})
    assert r.status_code == 201
    assert r.json()["user"]["username"] == username
    assert r.json()["profile"]["completed"] is False

    me = client.get("/api/auth/me")
    assert me.status_code == 200

    r = client.put(
        "/api/profiles/me",
        json={"language": "en", "region": "Yangon", "situation_category": "digital", "completed": True},
    )
    assert r.status_code == 200
    assert r.json()["profile"]["completed"] is True
    assert r.json()["profile"]["language"] == "en"

    dup = client.post("/api/auth/register", json={"username": username, "password": "correct-horse-1"})
    assert dup.status_code == 409

    weak = client.post("/api/auth/register", json={"username": "weakuser1", "password": "short"})
    assert weak.status_code == 422

    bad = client.post("/api/auth/login", json={"username": username, "password": "wrong-password"})
    assert bad.status_code == 401

    ok = client.post("/api/auth/login", json={"username": username, "password": "correct-horse-1"})
    assert ok.status_code == 200

    client.post("/api/auth/logout")
    assert client.get("/api/auth/me").status_code == 401
