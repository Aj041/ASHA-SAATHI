import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.database.db import get_db, init_db
from app.main import app


class DatabaseTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.data_dir = Path(self.temp_dir.name)
        self.env = patch.dict(os.environ, {"DATA_DIR": str(self.data_dir)})
        self.env.start()
        init_db()

    def tearDown(self):
        self.env.stop()
        self.temp_dir.cleanup()

    def test_schema_initialization_is_idempotent_and_preserves_rows(self):
        with get_db() as db:
            tables = {row["name"] for row in db.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table'"
            )}
            self.assertTrue({"beneficiaries", "visits", "followups"}.issubset(tables))
            db.execute("INSERT INTO beneficiaries (name) VALUES (?)", ("Synthetic Person",))
        init_db()
        with get_db() as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM beneficiaries").fetchone()[0], 1)

    def test_visit_followup_constraints_and_persistence(self):
        with get_db() as db:
            beneficiary_id = db.execute(
                "INSERT INTO beneficiaries (name, age, village) VALUES (?, ?, ?)",
                ("Synthetic Person", 26, "Sample Village"),
            ).lastrowid
            visit_id = db.execute(
                "INSERT INTO visits (beneficiary_id, visit_date, transcript, confirmed) VALUES (?, ?, ?, ?)",
                (beneficiary_id, "2026-01-10", "Synthetic visit", 1),
            ).lastrowid
            db.execute(
                "INSERT INTO followups (visit_id, due_date, reason) VALUES (?, ?, ?)",
                (visit_id, "2026-01-17", "Synthetic follow-up"),
            )
            with self.assertRaises(Exception):
                db.execute(
                    "INSERT INTO visits (beneficiary_id, visit_date, transcript, confirmed) VALUES (?, ?, ?, ?)",
                    (beneficiary_id, "2026-01-11", "Not confirmed", 0),
                )
            with self.assertRaises(Exception):
                db.execute(
                    "INSERT INTO visits (beneficiary_id, visit_date, transcript, confirmed) VALUES (?, ?, ?, ?)",
                    (99999, "2026-01-11", "Invalid beneficiary", 1),
                )
            with self.assertRaises(Exception):
                db.execute(
                    "INSERT INTO followups (visit_id, due_date, reason, status) VALUES (?, ?, ?, ?)",
                    (visit_id, "2026-01-17", "Invalid status", "unknown"),
                )
        # A new connection sees committed rows.
        with get_db() as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM visits").fetchone()[0], 1)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM followups").fetchone()[0], 1)

    def test_transaction_rolls_back_on_error(self):
        with self.assertRaises(RuntimeError):
            with get_db() as db:
                db.execute("INSERT INTO beneficiaries (name) VALUES (?)", ("Rollback Person",))
                raise RuntimeError("force rollback")
        with get_db() as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM beneficiaries").fetchone()[0], 0)

    def test_health_endpoint_checks_database(self):
        with TestClient(app) as client:
            response = client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {
            "status": "healthy",
            "service": "ASHA Saathi Backend",
            "database": "connected",
            "version": "0.1.0",
        })


if __name__ == "__main__":
    unittest.main()
