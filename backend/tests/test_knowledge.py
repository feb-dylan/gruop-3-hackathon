from fastapi.testclient import TestClient

from app import db
from app.ingest import ingest_team_sources
from app.knowledge import search_knowledge
from app.main import app

client = TestClient(app)

DEMO_EN = (
    "My husband keeps asking for my Facebook password. He checks everyone "
    "I talk to and demands that I share my live location whenever I go outside."
)
DEMO_MY = (
    "ကျွန်မ၏ ခင်ပွန်းက Facebook စကားဝှက်ကို အမြဲတောင်းနေပါတယ်။ "
    "ကျွန်မ စကားပြောသူ အားလုံးကို စစ်ဆေးပြီး အပြင်သွားတိုင်း တည်နေရာကို ပို့ခိုင်းပါတယ်။"
)
TEAM_FILES = {
    "Sexual Abuse.docx",
    "Emotional Abuse.docx",
    "Physical Abuse.docx",
    "Laws.txt",
    "Myanmar Penal Code 1860 (MLIS 2019) EN.txt",
    "Child Rights Law 2019 (EN).txt",
    "Telecommunications Law 2013 (EN).txt",
    "GEN Service Provision Myanmar (EN).txt",
    "NNEDV Technology Safety (EN).txt",
    "WHO RESPECT Framework (EN).txt",
    "Case SGHC 119-2017 Hurt (EN).txt",
    "Sexual_Abuse_MM.docx",
    "Myanmar_digital_abuse_MM.docx",
    "Myanmar_economic_abuse_MM.docx",
    "Myanmar_emotional_abuse_MM.docx",
    "Myanmar_physical_abuse_MM.docx",
    "Istanbul Convention (EN).txt",
}


def test_team_sources_ingested_two_language_kbs():
    conn = db.connect()
    try:
        sources = conn.execute("SELECT file_name, language FROM knowledge_sources").fetchall()
        en_chunks = conn.execute(
            "SELECT COUNT(*) FROM knowledge_chunks WHERE language = 'en'"
        ).fetchone()[0]
        my_chunks = conn.execute(
            "SELECT COUNT(*) FROM knowledge_chunks WHERE language = 'my'"
        ).fetchone()[0]
    finally:
        conn.close()
    assert {s["file_name"] for s in sources} == TEAM_FILES
    assert en_chunks >= 200  # docx (17) + MLIS batch + NNEDV/RESPECT/case/Istanbul
    assert my_chunks >= 75  # Laws.txt (25) + Myanmar abuse MM docx (~53)


def test_ingest_is_idempotent():
    ingest_team_sources()
    conn = db.connect()
    try:
        count = conn.execute("SELECT COUNT(*) FROM knowledge_chunks").fetchone()[0]
    finally:
        conn.close()
    ingest_team_sources()
    conn = db.connect()
    try:
        assert conn.execute("SELECT COUNT(*) FROM knowledge_chunks").fetchone()[0] == count
    finally:
        conn.close()


def test_english_search_finds_section_375():
    hits = search_knowledge("rape without her consent fear of death or hurt", "en")
    assert hits
    # Official MLIS Penal Code §375 and the team Sexual Abuse.docx both qualify;
    # either may rank first, but the top hit must be a §375 rape chunk.
    assert "375" in hits[0]["heading"]
    assert hits[0]["source_file"] in TEAM_FILES


def test_section_number_search():
    hits = search_knowledge("375", "en")
    assert hits and "375" in hits[0]["heading"]


def test_burmese_search_finds_laws_digital_section():
    hits = search_knowledge("စကားဝှက် အတင်းတောင်းခြင်း", "my")
    assert hits
    assert hits[0]["source_file"] == "Laws.txt"
    assert hits[0]["language"] == "my"
    assert hits[0]["category"] == "digital"


def test_chat_returns_knowledge_with_provenance():
    response = client.post("/api/support/chat", json={"text": DEMO_EN, "language": "en"})
    assert response.status_code == 200
    knowledge = response.json()["knowledge"]
    assert knowledge
    assert all(hit["source_file"] in TEAM_FILES for hit in knowledge)
    assert all(hit["heading"] and hit["excerpt"] for hit in knowledge)


def test_chat_burmese_returns_knowledge():
    response = client.post("/api/support/chat", json={"text": DEMO_MY, "language": "my"})
    assert response.status_code == 200
    knowledge = response.json()["knowledge"]
    assert knowledge
    assert any(hit["language"] == "my" for hit in knowledge)


def test_knowledge_search_endpoint():
    response = client.get("/api/knowledge/search", params={"q": "criminal intimidation", "language": "en"})
    assert response.status_code == 200
    hits = response.json()
    assert hits
    assert "503" in hits[0]["heading"]


def test_official_penal_code_376_punishment():
    hits = search_knowledge("punishment for rape wife imprisonment", "en")
    assert hits
    assert hits[0]["source_file"].startswith("Myanmar Penal Code")
    assert "376" in hits[0]["heading"]


def test_telecom_66d_search():
    hits = search_knowledge("extortion coercion unlawful restriction defamation telecommunications network", "en")
    assert hits
    assert hits[0]["source_file"].startswith("Telecommunications")
    assert hits[0]["category"] == "digital"


def test_child_rights_sexual_violence_definition():
    hits = search_knowledge("sexual violence means force threat coercion child", "en")
    assert hits
    assert hits[0]["source_file"].startswith("Child Rights")


def test_gen_services_search():
    hits = search_knowledge("available services GBV survivors Myanmar shelter police health", "en")
    assert hits
    assert hits[0]["category"] == "services"


def test_nnedv_tech_safety_search():
    hits = search_knowledge("spyware safer device change passwords monitored computer", "en")
    assert hits
    assert hits[0]["source_file"].startswith("NNEDV")
    assert hits[0]["category"] == "digital"


def test_respect_framework_search():
    hits = search_knowledge("relationship skills strengthened empowerment services ensured poverty reduced", "en")
    assert hits
    assert hits[0]["category"] == "prevention"


def test_singapore_case_search():
    hits = search_knowledge("domestic maid victim bruising credibility inconsistencies failure to seek help", "en")
    assert hits
    assert any(hit["source_file"].startswith("Case SGHC") for hit in hits)
