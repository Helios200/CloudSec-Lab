"""Exercise the optional local UI without changing the production API tests."""

from fastapi.testclient import TestClient

from app.main import app as api
from explorer.preview import app

preview = TestClient(app)
production = TestClient(api)


def test_local_assets_only() -> None:
    assert production.get("/explorer/").status_code == 404
    page = preview.get("/explorer")
    assert page.status_code == 200
    assert "Infrastructure explorer" in page.text
    for asset in ("app.js", "styles.css", "brand.svg"):
        assert preview.get("/explorer/" + asset).status_code == 200
    assert preview.get("/explorer/preview.py").status_code == 404
    assert preview.get("/explorer/README.md").status_code == 404


def test_original_routes_preserved() -> None:
    for path in ("/", "/health", "/security-info", "/openapi.json"):
        response = preview.get(path)
        assert response.status_code == 200
        assert response.json() == production.get(path).json()
    for path in ("/docs", "/redoc"):
        assert preview.get(path).status_code == 404
