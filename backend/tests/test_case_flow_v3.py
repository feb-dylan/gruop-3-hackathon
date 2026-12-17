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


def test_per_abuse_case_helper_thread_and_packet():
    guest = TestClient(app)
    created = guest.post(
        "/api/cases",
        json={
            "category": "digital",
            "summary": "He demands my passwords and checks my phone every day.",
            "preferred_contact": "message after 6pm",
            "urgency": "normal",
            "consent": True,
            "consent_police": True,
            "consent_medical": False,
            "details": {
                "accounts_involved": "Facebook, Gmail",
                "screenshots_saved": True,
                "location_shared": "yes",
                "safe_device": False,
            },
        },
    )
    assert created.status_code == 201
    body = created.json()
    assert body["status"] == "submitted"
    assert body["ref_code"].startswith("HS-")
    access = body["access_code"]
    case_id = body["id"]
    headers = {"X-Case-Access": access}

    # Survivor can open her case with the access code; wrong code is denied.
    assert guest.get(f"/api/cases/{case_id}", headers=headers).status_code == 200
    assert guest.get(f"/api/cases/{case_id}", headers={"X-Case-Access": "wrong"}).status_code == 403

    # Helper flow: login as promoted admin, reply, packet, survivor reply.
    username = f"helper_{uuid.uuid4().hex[:8]}"
    helper = TestClient(app)
    assert helper.post(
        "/api/auth/register", json={"username": username, "password": "helper-pass-1"}
    ).status_code == 201
    _promote(username)
    helper = TestClient(app)
    assert helper.post(
        "/api/auth/login", json={"username": username, "password": "helper-pass-1"}
    ).status_code == 200

    detail = helper.get(f"/api/admin/cases/{case_id}").json()
    assert detail["details"]["accounts_involved"] == "Facebook, Gmail"
    assert detail["consent_police"] is True
    assert "access_hash" not in detail

    messaged = helper.post(
        f"/api/admin/cases/{case_id}/messages",
        json={"body": "Thank you. Is it safe to call you after 6pm?"},
    )
    assert messaged.status_code == 200
    assert messaged.json()["status"] == "needs_info"
    assert messaged.json()["messages"][-1]["sender"] == "helper"

    replied = guest.post(
        f"/api/cases/{case_id}/messages",
        json={"body": "Yes, after 6pm is safe."},
        headers=headers,
    )
    assert replied.status_code == 200
    assert replied.json()["status"] == "info_provided"

    packet_res = helper.post(f"/api/admin/cases/{case_id}/packet")
    assert packet_res.status_code == 200
    packet = packet_res.json()["packet"]
    assert body["ref_code"] in packet
    assert "Facebook, Gmail" in packet
    assert "Consent to share with police: YES" in packet
    assert packet_res.json()["case"]["status"] == "packet_ready"

    # Survivor sees the packet-ready status with her access code.
    seen = guest.get(f"/api/cases/{case_id}", headers=headers).json()
    assert seen["status"] == "packet_ready"
    assert seen["packet"]


def test_my_cases_requires_login():
    client = TestClient(app)
    assert client.get("/api/cases/mine").status_code == 401
