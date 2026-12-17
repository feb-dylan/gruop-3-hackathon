from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_spa_deep_links_serve_index():
    # Deep links must survive a reload (client router takes over), not 404.
    if not DIST.is_dir():
        return  # backend-only checkout: frontend not built
    for path in ("/support", "/journal", "/admin"):
        response = client.get(path)
        assert response.status_code == 200
        assert "text/html" in response.headers["content-type"]
    assert client.get("/assets/not-a-real-file.js").status_code == 404
    unknown_api = client.get("/api/does-not-exist")
    assert unknown_api.status_code == 404
    assert unknown_api.headers["content-type"].startswith("application/json")
