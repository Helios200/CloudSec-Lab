"""Exercise the optional local UI without changing the production API tests."""

from unittest import TestCase

from fastapi.testclient import TestClient

from app.main import app as api
from explorer.preview import app

preview = TestClient(app)
production = TestClient(api)


class LocalPreview(TestCase):
    def test_local_assets_only(self) -> None:
        self.assertEqual(production.get("/explorer/").status_code, 404)
        page = preview.get("/explorer")
        self.assertEqual(page.status_code, 200)
        self.assertIn("Infrastructure explorer", page.text)
        for asset in ("app.js", "styles.css", "brand.svg"):
            with self.subTest(asset=asset):
                self.assertEqual(preview.get("/explorer/" + asset).status_code, 200)
        self.assertEqual(preview.get("/explorer/preview.py").status_code, 404)
        self.assertEqual(preview.get("/explorer/README.md").status_code, 404)

    def test_original_routes_preserved(self) -> None:
        for path in ("/", "/health", "/security-info", "/openapi.json"):
            with self.subTest(path=path):
                response = preview.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json(), production.get(path).json())
        for path in ("/docs", "/redoc"):
            self.assertEqual(preview.get(path).status_code, 404)
