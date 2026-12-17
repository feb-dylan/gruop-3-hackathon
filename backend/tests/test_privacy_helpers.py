import uuid

from fastapi.testclient import TestClient

from app import db
from app.main import app


def _promote(username: str) -> None:
    conn = db.connect()
    try:
        conn.execute("UPDATE users SET role = 'police' WHERE username = ?", (username,))
        conn.commit()
    finally:
        conn.close()


def _new_user(prefix: str) -> tuple[TestClient, str, str]:
    client = TestClient(app)
    username = f"{prefix}_{uuid.uuid4().hex[:8]}"
    password = "correct-horse-1"
    assert client.post("/api/auth/register", json={"username": username, "password": password}).status_code == 201
    return client, username, password


def test_feedback_records_without_storing_text():
    client = TestClient(app)
    r = client.post("/api/feedback", json={"rating": "down", "category": "digital", "comment": "too vague"})
    assert r.status_code == 201
    assert r.json() == {"status": "recorded"}
    conn = db.connect()
    try:
        row = conn.execute("SELECT rating, category, comment FROM ai_feedback ORDER BY id DESC").fetchone()
        assert tuple(row) == ("down", "digital", "too vague")
    finally:
        conn.close()


def test_delete_my_data_keeps_account_but_removes_cases():
    client, _username, _password = _new_user("privacy")
    case = client.post(
        "/api/cases",
        json={"summary": "He checks my phone every day.", "consent": True},
    )
    assert case.status_code == 201
    assert client.put("/api/profiles/me", json={"region": "Yangon", "completed": True}).status_code == 200

    r = client.delete("/api/profiles/me/data")
    assert r.status_code == 200
    me = client.get("/api/auth/me").json()
    assert me["profile"]["region"] == ""
    assert client.get("/api/cases/mine").json() == []


def test_delete_account_requires_password_and_removes_everything():
    client, username, password = _new_user("deleteaccount")
    wrong = client.request("DELETE", "/api/profiles/me", json={"password": "wrong-pass-1"})
    assert wrong.status_code == 403
    r = client.request("DELETE", "/api/profiles/me", json={"password": password})
    assert r.status_code == 200
    assert client.get("/api/auth/me").status_code == 401
    conn = db.connect()
    try:
        assert conn.execute("SELECT id FROM users WHERE username = ?", (username,)).fetchone() is None
    finally:
        conn.close()


def test_helper_letter_upload_and_admin_read():
    helper_client, helper_name, _ = _new_user("letter")
    # Must apply first.
    early = helper_client.post(
        "/api/helpers/letter", content=b"%PDF-1.4 fake", headers={"Content-Type": "application/pdf"}
    )
    assert early.status_code == 422

    helper_client.post(
        "/api/helpers/apply",
        json={"display_name": "Ko Aung", "bio": "Listening", "region": "Mandalay", "languages": "Burmese"},
    )
    pdf = b"%PDF-1.4\n% fake NGO letter for tests\n"
    r = helper_client.post(
        "/api/helpers/letter",
        content=pdf,
        headers={"Content-Type": "application/pdf", "X-File-Name": "ngo-letter.pdf"},
    )
    assert r.status_code == 200
    assert r.json()["letter_name"] == "ngo-letter.pdf"

    # Public helper list never exposes the file, only the letter's name (and none until verified).
    assert all("letter_path" not in h for h in TestClient(app).get("/api/helpers").json())

    admin_client, admin_name, _ = _new_user("letteradmin")
    _promote(admin_name)
    admin_client = TestClient(app)
    admin_client.post("/api/auth/login", json={"username": admin_name, "password": "correct-horse-1"})
    listing = admin_client.get("/api/admin/helpers").json()
    target = next(h for h in listing if h["display_name"] == "Ko Aung")
    assert target["letter_name"] == "ngo-letter.pdf"

    letter = admin_client.get(f"/api/admin/helpers/{target['user_id']}/letter")
    assert letter.status_code == 200
    assert letter.content == pdf
    assert helper_client.get(f"/api/admin/helpers/{target['user_id']}/letter").status_code == 403

    helper_client, helper_name, _ = _new_user("helper")
    r = helper_client.post(
        "/api/helpers/apply",
        json={"display_name": "Daw Su", "bio": "I listen and explain rights.", "region": "Yangon", "languages": "Burmese"},
    )
    assert r.status_code == 201
    assert r.json()["status"] == "pending"
    # Not public until verified.
    assert all(h["display_name"] != "Daw Su" for h in TestClient(app).get("/api/helpers").json())

    admin_client, admin_name, _ = _new_user("adminh")
    _promote(admin_name)
    admin_client = TestClient(app)
    assert admin_client.post("/api/auth/login", json={"username": admin_name, "password": "correct-horse-1"}).status_code == 200

    listing = admin_client.get("/api/admin/helpers").json()
    target = next(h for h in listing if h["display_name"] == "Daw Su")
    verified = admin_client.patch(f"/api/admin/helpers/{target['user_id']}", json={"status": "verified"})
    assert verified.status_code == 200
    assert verified.json()["status"] == "verified"
    public = TestClient(app).get("/api/helpers").json()
    assert any(h["display_name"] == "Daw Su" for h in public)

    blocked = admin_client.patch(f"/api/admin/helpers/{target['user_id']}", json={"status": "blocked"})
    assert blocked.json()["status"] == "blocked"
    assert all(h["display_name"] != "Daw Su" for h in TestClient(app).get("/api/helpers").json())

    # Blocked helpers cannot re-apply into verified state.
    reapply = helper_client.post(
        "/api/helpers/apply", json={"display_name": "Daw Su", "bio": "x", "region": "Yangon", "languages": "Burmese"}
    )
    assert reapply.json()["status"] == "pending"

    # Normal users cannot change helper status.
    forbidden = helper_client.patch(f"/api/admin/helpers/{target['user_id']}", json={"status": "verified"})
    assert forbidden.status_code == 403
