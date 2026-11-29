import asyncio
import os
from datetime import datetime, timedelta
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient

from app.api_security import ApiSecurityMiddleware, MAX_API_BODY_BYTES
from app.database.db import get_db
from app.main import app


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.env = patch.dict(os.environ, {
            "DATA_DIR": str(Path(self.temp_dir.name)), "REQUIRE_EXTRACTION_DRAFT": "false",
            "AI_ENABLED": "false", "GROQ_API_KEY": "",
        })
        self.env.start()
        self.client_context = TestClient(app, raise_server_exceptions=False)
        self.client = self.client_context.__enter__()

    def tearDown(self):
        self.client_context.__exit__(None, None, None)
        self.env.stop()
        self.temp_dir.cleanup()

    def draft(self, **updates):
        data = {
            "beneficiary_name": "Synthetic Anita", "age": 26, "category": "pregnant",
            "village": "Sample Village", "visit_date": "2026-11-28", "language": "en-IN",
            "transcript": "Synthetic visit note", "observations": {"weight_kg": None},
            "services": ["counselling"], "notes": None,
            "followups": [{"due_date": "2026-12-05", "reason": "Scheduled follow-up"}],
        }
        data.update(updates)
        return data

    def save_new(self, draft=None):
        return self.client.post("/api/visits", json={
            "visit": draft or self.draft(), "confirmed": True, "create_beneficiary": True,
        })

    def test_validation_errors_do_not_return_raw_request_data(self):
        marker = "fictional validation sentinel"
        cases = [
            ("/api/visits/extract", {"transcript": marker, "language": marker}),
            ("/api/visits", {"confirmed": True, "visit": {"transcript": marker}}),
            ("/api/visits", {"confirmed": True, "visit": self.draft(
                transcript=marker, observations={"weight_kg": marker},
            )}),
        ]
        for path, payload in cases:
            with self.subTest(path=path):
                response = self.client.post(path, json=payload)
                self.assertEqual(response.status_code, 422, response.text)
                self.assertNotIn(marker, response.text)
                self.assertTrue(response.json()["detail"])
                self.assertTrue(all(set(item) == {"loc", "msg", "type"}
                                    for item in response.json()["detail"]))

    def test_unexpected_api_failure_does_not_log_or_return_exception_data(self):
        marker = "fictional exception sentinel"
        with patch("app.services.extraction_service.extract_visit", side_effect=RuntimeError(marker)):
            with self.assertLogs("app.api_security", level="ERROR") as logs:
                response = self.client.post("/api/visits/extract", json={"transcript": marker})
        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.json(), {"detail": "Internal server error"})
        self.assertNotIn(marker, " ".join(logs.output))
        self.assertTrue(all(record.exc_info is None for record in logs.records))

    def test_large_api_payload_is_rejected_before_extraction(self):
        with patch("app.services.extraction_service.extract_visit") as extract:
            response = self.client.post("/api/visits/extract", json={"transcript": "x" * MAX_API_BODY_BYTES})
        self.assertEqual(response.status_code, 413)
        self.assertEqual(response.json(), {"detail": "Request body too large"})
        extract.assert_not_called()
        with get_db() as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM extraction_drafts").fetchone()[0], 0)

    def test_api_limits_actual_streamed_bytes_without_content_length(self):
        async def exercise(size):
            app_reached = False
            responses = []
            packets = iter([
                {"type": "http.request", "body": b"a" * (MAX_API_BODY_BYTES - 1), "more_body": True},
                {"type": "http.request", "body": b"b" * size, "more_body": False},
            ])

            async def receive():
                return next(packets)

            async def send(message):
                responses.append(message)

            async def downstream(scope, receive_body, _send):
                nonlocal app_reached
                app_reached = True
                message = await receive_body()
                self.assertEqual(len(message["body"]), MAX_API_BODY_BYTES)
                self.assertFalse(message["more_body"])

            await ApiSecurityMiddleware(downstream)(
                {"type": "http", "path": "/api/visits", "headers": []}, receive, send,
            )
            return app_reached, responses

        self.assertEqual(asyncio.run(exercise(1)), (True, []))
        reached, responses = asyncio.run(exercise(2))
        self.assertFalse(reached)
        self.assertEqual(responses[0]["status"], 413)

    def test_frontend_serves_build_assets_without_serving_dotfiles(self):
        root = Path(self.temp_dir.name) / "dist"
        (root / "assets").mkdir(parents=True)
        (root / "index.html").write_text("fictional application", encoding="utf-8")
        (root / "assets" / "bundle.js").write_text("export {};", encoding="utf-8")
        (root / ".env.local").write_text("fictional secret sentinel", encoding="utf-8")
        with patch("app.main._FRONTEND_DIST", root), patch("app.main._FRONTEND_INDEX", root / "index.html"):
            self.assertEqual(self.client.get("/assets/bundle.js").text, "export {};")
            self.assertEqual(self.client.get("/confirm").text, "fictional application")
            response = self.client.get("/.env.local")
            self.assertEqual(response.status_code, 404)
            self.assertNotIn("fictional secret sentinel", response.text)

    def test_beneficiary_list_empty_and_search(self):
        self.assertEqual(self.client.get("/api/beneficiaries").json(), [])
        self.save_new()
        self.save_new(self.draft(beneficiary_name="Different Person", followups=[]))
        result = self.client.get("/api/beneficiaries", params={"name": "Anita"})
        self.assertEqual(result.status_code, 200)
        self.assertEqual([b["name"] for b in result.json()], ["Synthetic Anita"])
        legacy_query = self.client.get("/api/beneficiaries", params={"q": "Anita"})
        self.assertEqual([b["name"] for b in legacy_query.json()], ["Synthetic Anita"])

    def test_beneficiary_search_offers_conservative_fuzzy_match_without_merging(self):
        self.save_new(self.draft(beneficiary_name="Synthetic Anita", followups=[]))
        result = self.client.get("/api/beneficiaries", params={"q": "Synthetik Anita"})
        self.assertEqual(result.status_code, 200)
        self.assertEqual([b["name"] for b in result.json()], ["Synthetic Anita"])
        self.save_new(self.draft(beneficiary_name="Synthetic Anita", followups=[]))
        self.assertEqual(len(self.client.get("/api/beneficiaries", params={"q": "Synthetic Anita"}).json()), 2)

    def test_cors_preflight_and_actual_api_methods(self):
        origins = ["http://localhost:5173", "http://127.0.0.1:5173"]
        for origin in origins:
            for method in ("GET", "POST", "PATCH"):
                preflight = self.client.options("/api/health", headers={
                    "Origin": origin,
                    "Access-Control-Request-Method": method,
                    "Access-Control-Request-Headers": "content-type",
                })
                self.assertEqual(preflight.status_code, 200)
                self.assertEqual(preflight.headers.get("access-control-allow-origin"), origin)
                self.assertIn(method, preflight.headers.get("access-control-allow-methods", ""))
                self.assertIn("content-type", preflight.headers.get("access-control-allow-headers", "").lower())

            health = self.client.get("/api/health", headers={"Origin": origin})
            extraction = self.client.post("/api/visits/extract", json={
                "transcript": "Synthetic beneficiary, BP 120/80",
            }, headers={"Origin": origin})
            patch_response = self.client.patch("/api/followups/999", json={
                "status": "completed",
            }, headers={"Origin": origin})
            self.assertEqual(health.headers.get("access-control-allow-origin"), origin)
            self.assertEqual(extraction.headers.get("access-control-allow-origin"), origin)
            self.assertEqual(patch_response.headers.get("access-control-allow-origin"), origin)

    def test_openapi_exposes_additive_extraction_contract(self):
        schema = app.openapi()
        extraction_schema = schema["components"]["schemas"]["ExtractionResponse"]["properties"]
        self.assertTrue({"field_status", "field_evidence", "field_sources", "extraction_source"} <= extraction_schema.keys())
        self.assertIn("is_demo_mode", extraction_schema)
        beneficiary_parameters = schema["paths"]["/api/beneficiaries"]["get"]["parameters"]
        self.assertEqual({parameter["name"] for parameter in beneficiary_parameters}, {"name", "q"})

    def test_confirmed_visit_and_followup_creation(self):
        response = self.save_new()
        self.assertEqual(response.status_code, 201, response.text)
        body = response.json()
        self.assertEqual(body["visit"]["confirmed"], True)
        self.assertEqual(body["visit"]["observations"]["weight_kg"], None)
        self.assertEqual(len(body["followups"]), 1)
        self.assertEqual(body["followups"][0]["status"], "pending")

    def test_unconfirmed_invalid_beneficiary_and_invalid_fields(self):
        payload = {"visit": self.draft(), "confirmed": False, "create_beneficiary": True}
        self.assertEqual(self.client.post("/api/visits", json=payload).status_code, 400)
        self.assertEqual(self.client.post("/api/visits", json={
            "visit": self.draft(beneficiary_id=999), "confirmed": True,
        }).status_code, 404)
        self.assertEqual(self.client.post("/api/visits", json={
            "visit": self.draft(age=-1), "confirmed": True, "create_beneficiary": True,
        }).status_code, 422)
        self.assertEqual(self.client.post("/api/visits", json={
            "visit": self.draft(), "confirmed": True,
        }).status_code, 400)

    def test_existing_beneficiary_and_duplicate_names_are_not_merged(self):
        first = self.save_new().json()
        existing = self.client.post("/api/visits", json={
            "visit": self.draft(beneficiary_id=first["beneficiary_id"]), "confirmed": True,
        })
        self.assertEqual(existing.status_code, 201, existing.text)
        duplicate = self.save_new(self.draft(followups=[])).json()
        self.assertNotEqual(duplicate["beneficiary_id"], first["beneficiary_id"])

    def test_history_and_unknown_beneficiary(self):
        created = self.save_new().json()
        history = self.client.get(f"/api/beneficiaries/{created['beneficiary_id']}/history")
        self.assertEqual(history.status_code, 200)
        self.assertEqual(len(history.json()["visits"]), 1)
        self.assertIn("followups", history.json()["visits"][0])
        self.assertEqual(self.client.get("/api/beneficiaries/999/history").status_code, 404)

    def test_followup_filters_update_invalid_values_and_unknown_id(self):
        created = self.save_new().json()
        followup = created["followups"][0]
        filtered = self.client.get("/api/followups", params={
            "status": "pending", "due_date": "2026-12-05", "beneficiary_id": created["beneficiary_id"],
        })
        self.assertEqual(len(filtered.json()), 1)
        updated = self.client.patch(f"/api/followups/{followup['id']}", json={"status": "completed"})
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json()["status"], "completed")
        self.assertEqual(self.client.patch(f"/api/followups/{followup['id']}", json={"status": "bad"}).status_code, 422)
        self.assertEqual(self.client.patch("/api/followups/999", json={"status": "pending"}).status_code, 404)

    def test_daily_briefing_uses_india_date(self):
        now = datetime.now(ZoneInfo("Asia/Kolkata")).date()
        self.save_new(self.draft(followups=[
            {"due_date": now.isoformat(), "reason": "Due today"},
            {"due_date": (now - timedelta(days=1)).isoformat(), "reason": "Overdue"},
        ]))
        result = self.client.get("/api/briefing")
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json()["current_date"], now.isoformat())
        self.assertEqual(result.json()["due_today_count"], 1)
        self.assertEqual(result.json()["overdue_count"], 1)
        self.assertIn("overdue", result.json()["briefing_text"])

    def test_extraction_returns_deterministic_draft(self):
        response = self.client.post("/api/visits/extract", json={"transcript": "Synthetic note"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["mode"], "demo")

    def test_failed_visit_transaction_rolls_back_all_inserts(self):
        with get_db() as db:
            db.execute("""CREATE TRIGGER reject_followup BEFORE INSERT ON followups
                         BEGIN SELECT RAISE(ABORT, 'synthetic failure'); END""")
        response = self.save_new()
        self.assertEqual(response.status_code, 500)
        with get_db() as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM beneficiaries").fetchone()[0], 0)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM visits").fetchone()[0], 0)


if __name__ == "__main__":
    unittest.main()
