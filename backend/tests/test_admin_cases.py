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


def test_guest_case_requires_consent_then_admin_flow():
    guest = TestClient(app)
    no_consent = guest.post(
        "/api/cases",
        json={"category": "digital", "summary": "He checks my phone every day.", "consent": False},
    )
    assert no_consent.status_code == 422

    created = guest.post(
        "/api/cases",
        json={
            "category": "digital",
            "summary": "He checks my phone every day and demands my password.",
            "preferred_contact": "message me after 6pm",
            "urgency": "urgent",
            "consent": True,
        },
    )
    assert created.status_code == 201
    case_id = created.json()["id"]

    # Guests and normal users cannot list cases.
    assert guest.get("/api/admin/cases").status_code == 401

    username = f"officer_{uuid.uuid4().hex[:8]}"
    officer = TestClient(app)
    reg = officer.post("/api/auth/register", json={"username": username, "password": "officer-pass-1"})
    assert reg.status_code == 201
    assert reg.json()["user"]["role"] == "user"
    assert officer.get("/api/admin/cases").status_code == 403

    _promote(username)
    officer2 = TestClient(app)
    login = officer2.post("/api/auth/login", json={"username": username, "password": "officer-pass-1"})
    assert login.json()["user"]["role"] == "police"

    listing = officer2.get("/api/admin/cases")
    assert listing.status_code == 200
    assert any(c["id"] == case_id for c in listing.json())

    detail = officer2.get(f"/api/admin/cases/{case_id}").json()
    assert detail["urgency"] == "urgent"
    assert detail["status"] == "submitted"

    updated = officer2.patch(
        f"/api/admin/cases/{case_id}",
        json={"status": "reviewing", "admin_note": "Called the number provided."},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "reviewing"
    assert updated.json()["admin_note"] == "Called the number provided."

    assert officer2.get("/api/admin/cases/999999").status_code == 404
