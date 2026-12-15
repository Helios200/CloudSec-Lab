"""API contract tests."""

from unittest import TestCase

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


class ApiContracts(TestCase):
    def test_root(self) -> None:
        response = client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(), {"application": "CloudSec-Lab", "status": "running"}
        )

    def test_health(self) -> None:
        response = client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "healthy"})

    def test_security_info_discloses_only_expected_fields(self) -> None:
        response = client.get("/security-info")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {
                "environment": "cloudsec-lab",
                "architecture": "private-backend",
                "secrets_in_source": False,
            },
        )

    def test_documentation_endpoints_are_disabled(self) -> None:
        self.assertEqual(client.get("/docs").status_code, 404)
        self.assertEqual(client.get("/redoc").status_code, 404)
