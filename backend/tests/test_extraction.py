import json
import os
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
import unicodedata
from unittest.mock import patch
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient

from app.database.db import get_db
from app.main import app
from app.models import VisitExtractionRequest
from app.services.extraction_service import extract_visit

FIXED_TODAY = date(2026, 12, 31)


class ExtractionUnitTests(unittest.TestCase):
    def setUp(self):
        self.ai_environment = patch.dict(os.environ, {"AI_ENABLED": "false"})
        self.ai_environment.start()

    def tearDown(self):
        self.ai_environment.stop()

    def extract(self, transcript, language="en-IN", visit_date=None):
        request = VisitExtractionRequest(transcript=transcript, language=language, visit_date=visit_date)
        return extract_visit(request, today=FIXED_TODAY)

    def test_complete_english_scenario_and_spoken_numbers(self):
        result = self.extract("Sunita Devi, seven months pregnant, blood pressure one twenty over eighty, iron tablets given, next checkup in two weeks.")
        data = result.extracted_data
        self.assertEqual(data.beneficiary_name, "Sunita Devi")
        self.assertEqual(data.category.value, "pregnant")
        self.assertIsNone(data.age)
        self.assertEqual(data.observations["pregnancy_month"], 7)
        self.assertEqual(data.observations["systolic_bp"], 120)
        self.assertEqual(data.observations["diastolic_bp"], 80)
        self.assertIn("iron_tablets", data.services)
        self.assertEqual(data.followups[0].due_date, date(2027, 1, 14))
        self.assertEqual(result.mode, "demo")
        self.assertFalse(result.needs_clarification)
        self.assertIn("not been saved", result.confirmation_text)

    def test_numeric_bp_pregnancy_week_and_age_are_distinct(self):
        result = self.extract("Anita, age 25, pregnant, twenty-eight weeks pregnant, BP 118/78.")
        self.assertEqual(result.extracted_data.age, 25)
        self.assertEqual(result.extracted_data.observations["pregnancy_weeks"], 28)
        self.assertNotIn("pregnancy_month", result.extracted_data.observations)
        self.assertEqual(result.extracted_data.observations["systolic_bp"], 118)

    def test_decimal_measurements_and_units(self):
        result = self.extract("Baby Aarav, newborn, weight 3.2 kg, temperature 37.2 degrees Celsius.")
        self.assertEqual(result.extracted_data.observations["weight_kg"], 3.2)
        self.assertEqual(result.extracted_data.observations["temperature_celsius"], 37.2)
        self.assertEqual(result.extracted_data.category.value, "newborn")

    def test_missing_name_and_optional_fields(self):
        result = self.extract("Blood pressure 120 over 80.")
        self.assertIsNone(result.extracted_data.beneficiary_name)
        self.assertEqual(result.missing_fields, ["beneficiary_name"])
        self.assertEqual(result.field_status["beneficiary_name"].value, "missing")
        self.assertTrue(result.needs_clarification)
        self.assertIsNone(result.extracted_data.age)
        self.assertIsNone(result.extracted_data.village)
        self.assertEqual(result.extracted_data.observations["systolic_bp"], 120)

    def test_conflicting_bp_is_not_arbitrarily_selected(self):
        result = self.extract("Sunita, BP 120/80, actually BP 130/85.")
        self.assertNotIn("systolic_bp", result.extracted_data.observations)
        self.assertIn("observations.blood_pressure", result.missing_fields)
        self.assertEqual(result.field_status["observations.systolic_bp"].value, "uncertain")
        self.assertTrue(result.needs_clarification)

    def test_invalid_or_missing_measurement_unit_requests_review(self):
        missing_unit = self.extract("Anita, weight 54.")
        self.assertNotIn("weight_kg", missing_unit.extracted_data.observations)
        self.assertIn("observations.weight_kg", missing_unit.missing_fields)
        invalid = self.extract("Anita, BP 20/500.")
        self.assertNotIn("systolic_bp", invalid.extracted_data.observations)
        self.assertIn("observations.blood_pressure", invalid.missing_fields)

    def test_negated_and_planned_services_are_not_completed(self):
        denied = self.extract("Anita, vaccination not given.")
        self.assertNotIn("vaccination", denied.extracted_data.services)
        self.assertEqual(denied.extracted_data.observations["vaccination_status"], "not_given")
        planned = self.extract("Anita, vaccination will be given.")
        self.assertNotIn("vaccination", planned.extracted_data.services)
        self.assertIn("services.vaccination", planned.missing_fields)

    def test_service_completion_stays_in_its_clause(self):
        result = self.extract(
            "Anita, vaccination, iron tablets given, weight was not measured, "
            "BP will be measured, counselling scheduled, home visit done."
        )
        self.assertEqual(result.extracted_data.services, ["iron_tablets", "home_visit"])
        self.assertNotIn("vaccination_status", result.extracted_data.observations)
        self.assertEqual(result.field_evidence["services.iron_tablets"], "iron tablets given")

    def test_conflicting_vaccination_is_unresolved_without_evidence_for_a_value(self):
        result = self.extract("Anita, vaccination given, vaccination was not given.")
        self.assertNotIn("vaccination", result.extracted_data.services)
        self.assertNotIn("vaccination_status", result.extracted_data.observations)
        self.assertIn("services.vaccination", result.extracted_data.unresolved_fields)
        self.assertNotIn("services.vaccination", result.field_evidence)
        self.assertNotIn("observations.vaccination_status", result.field_evidence)

    def test_conflicting_and_unsupported_values_are_withheld(self):
        for transcript, path, key in (
            ("weight 54 kg, 56 kg", "observations.weight_kg", "weight_kg"),
            ("weight 54 kg and weight 56 kg", "observations.weight_kg", "weight_kg"),
            ("temperature 37 C, temperature 98 Fahrenheit", "observations.temperature_celsius", "temperature_celsius"),
            ("BP 120/80, 130/85", "observations.blood_pressure", "systolic_bp"),
            ("BP 120/80 and BP 130", "observations.blood_pressure", "systolic_bp"),
            ("seven months pregnant, eight months pregnant", "observations.pregnancy_month", "pregnancy_month"),
            ("weight -54 kg", "observations.weight_kg", "weight_kg"),
        ):
            with self.subTest(transcript=transcript):
                result = self.extract(f"Anita, {transcript}.")
                self.assertNotIn(key, result.extracted_data.observations)
                self.assertIn(path, result.extracted_data.unresolved_fields)
                self.assertNotIn(f"observations.{key}", result.field_evidence)

    def test_evidence_preserves_original_spoken_numbers_and_script(self):
        transcript = "रीमा, उम्र २४, BP one twenty over eighty, iron tablets given."
        result = self.extract(transcript, "hi-IN")
        self.assertEqual(result.extraction_source, "deterministic")
        self.assertEqual(result.field_evidence["age"], "उम्र २४")
        self.assertEqual(result.field_evidence["observations.systolic_bp"], "BP one twenty over eighty")
        self.assertEqual(result.field_evidence["observations.diastolic_bp"], "BP one twenty over eighty")
        for path, excerpt in result.field_evidence.items():
            self.assertIn(excerpt, transcript)
            self.assertEqual(result.field_sources[path], "deterministic")
        self.assertNotIn("visit_date", result.field_evidence)
        self.assertNotIn("blood_pressure_measured", result.extracted_data.services)

    def test_negated_category_and_hypothetical_measurement_are_omitted(self):
        result = self.extract("Anita, not pregnant, pregnancy test, if BP 140/90, weight 54 kg.")
        self.assertIsNone(result.extracted_data.category)
        self.assertNotIn("systolic_bp", result.extracted_data.observations)
        self.assertEqual(result.extracted_data.observations["weight_kg"], 54)


    def test_relative_and_explicit_followups_and_calendar_rollover(self):
        relative = self.extract("Anita, follow-up tomorrow.", visit_date=date(2026, 12, 31))
        self.assertEqual(relative.extracted_data.followups[0].due_date, date(2027, 1, 1))
        explicit = self.extract("Anita, next checkup on 2027-01-05.", visit_date=date(2026, 12, 31))
        self.assertEqual(explicit.extracted_data.followups[0].due_date, date(2027, 1, 5))

    def test_roman_hindi_service_negation_overrides_completion_word(self):
        for phrase in ("vaccination given nahi thi", "vaccination nahi diya"):
            with self.subTest(phrase=phrase):
                result = self.extract(f"Anita, {phrase}, counselling provided.", "hi-IN")
                self.assertEqual(result.extracted_data.services, ["counselling"])
                self.assertEqual(result.extracted_data.observations["vaccination_status"], "not_given")
                self.assertEqual(result.field_evidence["observations.vaccination_status"], phrase)

        planned = self.extract("Anita, vaccination nahi diya jayega next visit.", "hi-IN")
        self.assertNotIn("vaccination", planned.extracted_data.services)
        self.assertNotIn("vaccination_status", planned.extracted_data.observations)

    def test_hinglish_relative_followups_use_visit_date(self):
        for phrase, expected in (
            ("अगली जांच दो weeks बाद", date(2027, 1, 11)),
            ("follow-up two days baad", date(2026, 12, 30)),
            ("follow-up kal", date(2026, 12, 29)),
        ):
            with self.subTest(phrase=phrase):
                result = self.extract(f"Anita, {phrase}.", "hi-IN", date(2026, 12, 28))
                self.assertEqual([item.due_date for item in result.extracted_data.followups], [expected])
                self.assertEqual(result.field_evidence["followups"], phrase)

        for phrase in (
            "follow-up kal hua tha", "completed follow-up kal", "vaccination kal",
            "अगली जांच दो or तीन weeks बाद", "follow-up 1.5 weeks baad",
        ):
            with self.subTest(phrase=phrase):
                result = self.extract(f"Anita, {phrase}.", "hi-IN", date(2026, 12, 28))
                self.assertEqual(result.extracted_data.followups, [])

    def test_asr_measurement_aliases_keep_verbatim_evidence(self):
        for transcript, bp, weight in (
            ("Neha, bee pee one twenty over eighty, wait sixty kg.", "bee pee one twenty over eighty", "wait sixty kg"),
            ("राधा, बी पी १२० पर ८०, वज़न ६० kilo.", "बी पी १२० पर ८०", "वज़न ६० kilo"),
            ("Anitha, bee pee 120/80, tooka 60 kg.", "bee pee 120/80", "tooka 60 kg"),
            ("ಮಾಲಾ, ಬಿಪಿ ೧೨೦/೮೦, ತೂಕ ೬೦ ಕೆ ಜಿ.", "ಬಿಪಿ ೧೨೦/೮೦", "ತೂಕ ೬೦ ಕೆ ಜಿ"),
        ):
            with self.subTest(transcript=transcript):
                result = self.extract(transcript)
                self.assertEqual(result.extracted_data.observations, {
                    "systolic_bp": 120, "diastolic_bp": 80, "weight_kg": 60,
                })
                self.assertEqual(result.extracted_data.services, [])
                self.assertEqual(result.field_evidence["observations.systolic_bp"], bp)
                self.assertEqual(result.field_evidence["observations.weight_kg"], weight)

    def test_asr_aliases_do_not_resolve_ambiguous_measurements(self):
        for phrase, field, blocker in (
            ("bee pee 120", "systolic_bp", "observations.blood_pressure"),
            ("bee pee 120/80, BP 130/90", "systolic_bp", "observations.blood_pressure"),
            ("bee pee 120 over 80 or 90", "diastolic_bp", "observations.blood_pressure"),
            ("bee pee 20/500", "systolic_bp", "observations.blood_pressure"),
            ("tooka 54", "weight_kg", "observations.weight_kg"),
            ("wait 54 kg or 56 kg", "weight_kg", "observations.weight_kg"),
            ("wait 54 kg, weight 56 kg", "weight_kg", "observations.weight_kg"),
            ("wait sixty minutes", "weight_kg", None),
            ("please wait while I carry 60 kg", "weight_kg", None),
        ):
            with self.subTest(phrase=phrase):
                result = self.extract(f"Anita, {phrase}.")
                self.assertNotIn(field, result.extracted_data.observations)
                self.assertNotIn(f"observations.{field}", result.field_evidence)
                if blocker:
                    self.assertIn(blocker, result.extracted_data.unresolved_fields)

    def test_hinglish_next_month_day_handles_month_and_year_rollover(self):
        year_rollover = self.extract(
            "Anita, next visit agle mahine 5 tareekh.", visit_date=date(2026, 12, 31),
        )
        self.assertEqual(year_rollover.extracted_data.followups[0].due_date, date(2027, 1, 5))

        month_rollover = self.extract(
            "Anita, follow-up next month 5th.", visit_date=date(2026, 1, 31),
        )
        self.assertEqual(month_rollover.extracted_data.followups[0].due_date, date(2026, 2, 5))

    def test_romanized_kannada_two_weeks_after_is_anchored_to_visit_date(self):
        result = self.extract(
            "Anita, next visit eradu vara nantara.", visit_date=date(2026, 12, 31),
        )
        self.assertEqual(result.extracted_data.followups[0].due_date, date(2027, 1, 14))

    def test_invalid_next_month_calendar_day_requests_clarification(self):
        result = self.extract(
            "Anita, next visit next month 31st.", visit_date=date(2026, 1, 31),
        )
        self.assertEqual(result.extracted_data.followups, [])
        self.assertIn("followups", result.missing_fields)
        self.assertTrue(result.needs_clarification)

    def test_next_month_without_visit_date_uses_current_ist_date(self):
        fixed = datetime(2026, 12, 31, 23, 50, tzinfo=ZoneInfo("Asia/Kolkata"))
        with patch("app.services.extraction_service.datetime") as clock:
            clock.now.return_value = fixed
            result = extract_visit(VisitExtractionRequest(
                transcript="Anita, next visit agle mahine 5 tareekh.",
            ))
        self.assertEqual(result.extracted_data.visit_date, date(2026, 12, 31))
        self.assertEqual(result.extracted_data.followups[0].due_date, date(2027, 1, 5))

    def test_partial_or_invalid_measurements_require_clarification_without_advice(self):
        partial_bp = self.extract("Anita, BP 130.")
        self.assertIn("observations.blood_pressure", partial_bp.missing_fields)
        self.assertTrue(partial_bp.needs_clarification)

        out_of_range_weight = self.extract("Anita, weight 400 kg.")
        self.assertNotIn("weight_kg", out_of_range_weight.extracted_data.observations)
        self.assertIn("observations.weight_kg", out_of_range_weight.missing_fields)
        self.assertTrue(out_of_range_weight.needs_clarification)
        self.assertFalse(any("advice" in question.casefold() for question in out_of_range_weight.clarification_questions))

    def test_anc_pnc_do_not_create_a_required_visit_type_or_infer_category(self):
        result = self.extract("Sunita Devi, ANC third checkup completed.")
        self.assertIsNone(result.extracted_data.category)
        self.assertNotIn("visit_type", type(result.extracted_data).model_fields)

    def test_hindi_patterns_and_native_digits(self):
        result = self.extract("सुनीता, सात महीने गर्भवती, रक्तचाप १२०/८०, आयरन की गोली दी गई, अगली जांच दो हफ्ते बाद।", "hi-IN")
        self.assertEqual(result.extracted_data.beneficiary_name, "सुनीता")
        self.assertEqual(result.extracted_data.observations["pregnancy_month"], 7)
        self.assertEqual(result.extracted_data.observations["systolic_bp"], 120)
        self.assertIn("iron_tablets", result.extracted_data.services)
        self.assertEqual(result.extracted_data.followups[0].due_date, date(2027, 1, 14))
        self.assertIn("पुष्टि करें", result.confirmation_text)

    def test_kannada_patterns_and_spoken_numbers(self):
        result = self.extract("ಸುನಿತಾ, ಏಳು ತಿಂಗಳು ಗರ್ಭಿಣಿ, ರಕ್ತದ ಒತ್ತಡ ೧೨೦/೮೦, ಕಬ್ಬಿಣದ ಮಾತ್ರೆ ನೀಡಲಾಗಿದೆ, ಮುಂದಿನ ಭೇಟಿ ಎರಡು ವಾರಗಳ ನಂತರ.", "kn-IN")
        self.assertEqual(result.extracted_data.beneficiary_name, "ಸುನಿತಾ")
        self.assertEqual(result.extracted_data.observations["pregnancy_month"], 7)
        self.assertEqual(result.extracted_data.observations["systolic_bp"], 120)
        self.assertIn("iron_tablets", result.extracted_data.services)
        self.assertEqual(result.extracted_data.followups[0].due_date, date(2027, 1, 14))
        self.assertIn("ದೃಢೀಕರಿಸಿ", result.confirmation_text)

    def test_code_mixed_and_explicit_id(self):
        result = self.extract("Anita, सात months pregnant, BP 120/80, follow-up tomorrow, beneficiary ID 42.", "hi-IN")
        self.assertEqual(result.extracted_data.beneficiary_id, 42)
        self.assertEqual(result.extracted_data.observations["pregnancy_month"], 7)
        self.assertEqual(result.extracted_data.followups[0].due_date, date(2027, 1, 1))

    def test_unicode_hindi_names_preserve_combining_marks_and_words(self):
        names = ["रीमा", "कविता", "अनन्या देवी"]
        for name in names:
            source_name = unicodedata.normalize("NFD", name)
            result = self.extract(f"{source_name}, age 24, child.")
            self.assertEqual(result.extracted_data.beneficiary_name, unicodedata.normalize("NFC", name))

    def test_unicode_kannada_names_preserve_combining_marks_and_words(self):
        names = ["ಮಾಲಾ", "ಕಾವ್ಯ", "ಅನನ್ಯಾ ದೇವಿ"]
        for name in names:
            source_name = unicodedata.normalize("NFD", name)
            result = self.extract(f"{source_name}, age 24, child.")
            self.assertEqual(result.extracted_data.beneficiary_name, unicodedata.normalize("NFC", name))

    def test_code_mixed_hindi_pregnancy_duration_and_native_numbers(self):
        result = self.extract("रीमा, सात months pregnant, उम्र २४, BP १२०/८०, next checkup in two weeks.", "hi-IN")
        self.assertEqual(result.extracted_data.beneficiary_name, "रीमा")
        self.assertEqual(result.extracted_data.age, 24)
        self.assertEqual(result.extracted_data.observations["pregnancy_month"], 7)
        self.assertNotIn("pregnancy_weeks", result.extracted_data.observations)
        self.assertEqual(result.extracted_data.observations["systolic_bp"], 120)

    def test_code_mixed_kannada_pregnancy_duration_and_native_numbers(self):
        result = self.extract("ಮಾಲಾ, ಏಳು months pregnant, age 26, BP 120/80, follow-up in two weeks.", "kn-IN")
        self.assertEqual(result.extracted_data.beneficiary_name, "ಮಾಲಾ")
        self.assertEqual(result.extracted_data.age, 26)
        self.assertEqual(result.extracted_data.observations["pregnancy_month"], 7)
        self.assertNotIn("pregnancy_weeks", result.extracted_data.observations)

    def test_unsupported_indic_name_requests_clarification(self):
        result = self.extract("BP 120/80, follow-up tomorrow.")
        self.assertIsNone(result.extracted_data.beneficiary_name)
        self.assertIn("beneficiary_name", result.missing_fields)
        self.assertIn("beneficiary_name", result.extracted_data.unresolved_fields)
        self.assertTrue(result.needs_clarification)

    def test_empty_rejected_and_unsupported_does_not_fabricate(self):
        with self.assertRaises(Exception):
            VisitExtractionRequest(transcript="   ")
        result = self.extract("Some unclear words without a supported visit detail")
        self.assertIsNone(result.extracted_data.beneficiary_name)
        self.assertIsNone(result.extracted_data.age)
        self.assertEqual(result.extracted_data.observations, {})
        self.assertEqual(result.extracted_data.services, [])
        self.assertTrue(result.needs_clarification)

    def test_india_current_date_is_used_when_date_is_absent(self):
        fixed = datetime(2027, 1, 1, 0, 10, tzinfo=ZoneInfo("Asia/Kolkata"))
        with patch("app.services.extraction_service.datetime") as clock:
            clock.now.return_value = fixed
            result = extract_visit(VisitExtractionRequest(transcript="Anita, follow-up tomorrow."))
        self.assertEqual(result.extracted_data.visit_date, date(2027, 1, 1))
        self.assertEqual(result.extracted_data.followups[0].due_date, date(2027, 1, 2))


class ExtractionApiTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.env = patch.dict(os.environ, {
            "DATA_DIR": str(Path(self.temp_dir.name)), "REQUIRE_EXTRACTION_DRAFT": "false",
            "AI_ENABLED": "false", "GROQ_API_KEY": "",
        })
        self.env.start()
        self.client_context = TestClient(app)
        self.client = self.client_context.__enter__()

    def tearDown(self):
        self.client_context.__exit__(None, None, None)
        self.env.stop()
        self.temp_dir.cleanup()

    def _save_payload(self):
        response = self.client.post("/api/visits/extract", json={
            "transcript": "Synthetic Anita, age 26, follow-up tomorrow",
            "visit_date": "2026-12-31",
        })
        self.assertEqual(response.status_code, 200, response.text)
        extraction = response.json()
        visit = extraction["extracted_data"]
        self.assertEqual(len(visit["followups"]), 1)
        visit["followups"].append({"due_date": "2027-01-08", "reason": "Second checkup"})
        return {"draft_id": extraction["draft_id"], "visit": visit,
                "confirmed": True, "create_beneficiary": True}

    def _saved_counts(self):
        with get_db() as db:
            return tuple(db.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
                         for table in ("beneficiaries", "visits", "followups"))

    def test_extraction_endpoint_and_no_database_writes(self):
        response = self.client.post("/api/visits/extract", json={
            "transcript": "Anita, pregnant, BP 120/80", "visit_date": "2026-12-31",
        })
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["mode"], "demo")
        self.assertIs(response.json()["is_demo_mode"], True)
        self.assertEqual(response.json()["field_status"]["beneficiary_name"], "stated")
        self.assertEqual(response.json()["field_status"]["observations.diastolic_bp"], "stated")
        self.assertIn("clarification_questions", response.json())
        self.assertEqual(len(response.json()["draft_id"]), 36)
        second = self.client.post("/api/visits/extract", json={
            "transcript": "Anita, pregnant, BP 120/80", "visit_date": "2026-12-31",
        }).json()
        self.assertNotEqual(response.json()["draft_id"], second["draft_id"])
        with get_db() as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM beneficiaries").fetchone()[0], 0)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM visits").fetchone()[0], 0)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM followups").fetchone()[0], 0)

    def test_unresolved_extraction_cannot_be_saved_as_confirmed(self):
        extraction = self.client.post("/api/visits/extract", json={
            "transcript": "BP 120/80, actually BP 130/85", "visit_date": "2026-12-31",
        }).json()
        draft = extraction["extracted_data"]
        draft["beneficiary_name"] = "Synthetic Person"
        draft["unresolved_fields"] = []  # Client metadata cannot clear server-tracked blockers.
        response = self.client.post("/api/visits", json={
            "visit": draft, "confirmed": True, "create_beneficiary": True,
            "draft_id": extraction["draft_id"],
        })
        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json()["detail"]["code"], "unresolved_clarification")
        with get_db() as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM beneficiaries").fetchone()[0], 0)

    def test_combined_measurement_conflicts_require_both_worker_corrections(self):
        response = self.client.post("/api/visits/extract", json={
            "transcript": "Anita, BP 118/78, BP 124/82, weight 54 kg, weight 55 kg",
            "visit_date": "2026-12-31",
        })
        self.assertEqual(response.status_code, 200, response.text)
        extraction = response.json()
        self.assertEqual(extraction["field_status"]["observations.systolic_bp"], "uncertain")
        self.assertEqual(extraction["field_status"]["observations.weight_kg"], "uncertain")
        self.assertNotIn("observations.systolic_bp", extraction["field_evidence"])
        self.assertNotIn("observations.weight_kg", extraction["field_evidence"])

        visit = extraction["extracted_data"]
        visit["unresolved_fields"] = []
        visit["observations"].update(systolic_bp=118, diastolic_bp=78)
        body = {"draft_id": extraction["draft_id"], "visit": visit, "confirmed": True,
                "create_beneficiary": True}
        blocked = self.client.post("/api/visits", json=body)
        self.assertEqual(blocked.status_code, 422)
        self.assertEqual(blocked.json()["detail"]["code"], "unresolved_clarification")
        self.assertEqual(self._saved_counts(), (0, 0, 0))

        visit["observations"]["weight_kg"] = 54
        saved = self.client.post("/api/visits", json=body)
        self.assertEqual(saved.status_code, 201, saved.text)
        self.assertEqual(saved.json()["visit"]["observations"]["weight_kg"], 54)

    def test_corrected_extraction_draft_can_be_confirmed_and_saved(self):
        extraction = self.client.post("/api/visits/extract", json={
            "transcript": "Anita, pregnant, BP 120/80", "visit_date": "2026-12-31",
        }).json()
        draft = extraction["extracted_data"]
        draft["beneficiary_name"] = "Anita Rao"
        draft["unresolved_fields"] = []
        draft["observations"]["systolic_bp"] = 120
        draft["observations"]["diastolic_bp"] = 80
        saved = self.client.post("/api/visits", json={
            "visit": draft, "confirmed": True, "create_beneficiary": True,
            "draft_id": extraction["draft_id"],
        })
        self.assertEqual(saved.status_code, 201, saved.text)
        self.assertEqual(saved.json()["visit"]["observations"]["systolic_bp"], 120)
        replay = self.client.post("/api/visits", json={
            "visit": draft, "confirmed": True, "create_beneficiary": True,
            "draft_id": extraction["draft_id"],
        })
        self.assertEqual(replay.status_code, 409)
        self.assertEqual(replay.json()["detail"]["code"], "draft_consumed")
        with get_db() as db:
            row = db.execute("SELECT consumed_at, saved_visit_id, extracted_data FROM extraction_drafts WHERE draft_id=?", (extraction["draft_id"],)).fetchone()
            self.assertIsNotNone(row["consumed_at"])
            self.assertIsNotNone(row["saved_visit_id"])
            self.assertIsNone(row["extracted_data"])

    def test_unknown_expired_and_transcript_mismatch(self):
        extraction = self.client.post("/api/visits/extract", json={"transcript": "BP 120/80"}).json()
        payload = {"visit": extraction["extracted_data"], "confirmed": True, "create_beneficiary": True, "draft_id": extraction["draft_id"]}
        unknown = dict(payload, draft_id="00000000-0000-4000-8000-000000000000")
        self.assertEqual(self.client.post("/api/visits", json=unknown).json()["detail"]["code"], "unknown_draft")
        payload["visit"]["transcript"] = "different transcript"
        self.assertEqual(self.client.post("/api/visits", json=payload).json()["detail"]["code"], "transcript_mismatch")
        payload["visit"]["transcript"] = "BP 120/80"
        payload["visit"]["language"] = "hi-IN"
        self.assertEqual(self.client.post("/api/visits", json=payload).json()["detail"]["code"], "invalid_correction")
        with get_db() as db:
            db.execute("UPDATE extraction_drafts SET expires_at=? WHERE draft_id=?", ("2000-01-01T00:00:00+00:00", extraction["draft_id"]))
        payload["visit"]["language"] = "en-IN"
        self.assertEqual(self.client.post("/api/visits", json=payload).json()["detail"]["code"], "draft_expired")

    def test_failed_save_does_not_consume_draft(self):
        extraction = self.client.post("/api/visits/extract", json={"transcript": "Synthetic Anita, age 26"}).json()
        visit = extraction["extracted_data"]
        visit["beneficiary_id"] = 999
        body = {"draft_id": extraction["draft_id"], "visit": visit, "confirmed": True}
        self.assertEqual(self.client.post("/api/visits", json=body).status_code, 404)
        with get_db() as db:
            row = db.execute("SELECT consumed_at FROM extraction_drafts WHERE draft_id=?", (extraction["draft_id"],)).fetchone()
            self.assertIsNone(row["consumed_at"])
        visit["beneficiary_id"] = None
        body["create_beneficiary"] = True
        retry = self.client.post("/api/visits", json=body)
        self.assertEqual(retry.status_code, 201, retry.text)

    def test_concurrent_submissions_consume_draft_once(self):
        body = self._save_payload()
        with ThreadPoolExecutor(max_workers=2) as pool:
            responses = list(pool.map(lambda _: self.client.post("/api/visits", json=body), range(2)))
        self.assertEqual(sorted(response.status_code for response in responses), [201, 409])
        duplicate = next(response for response in responses if response.status_code == 409)
        self.assertEqual(duplicate.json()["detail"]["code"], "draft_consumed")
        self.assertEqual(self._saved_counts(), (1, 1, 2))

    def test_default_draft_expiry_is_thirty_minutes(self):
        now = datetime(2026, 12, 31, tzinfo=timezone.utc)
        with patch.dict(os.environ), patch("app.services.api_service._utcnow", return_value=now):
            os.environ.pop("EXTRACTION_DRAFT_TTL_SECONDS", None)
            body = self._save_payload()
        with get_db() as db:
            draft = db.execute("SELECT original_transcript, expires_at FROM extraction_drafts WHERE draft_id=?",
                               (body["draft_id"],)).fetchone()
            self.assertEqual(draft["original_transcript"], body["visit"]["transcript"])
            self.assertEqual(datetime.fromisoformat(draft["expires_at"]), now + timedelta(minutes=30))

    def test_lost_save_response_retry_preserves_consumed_marker_after_expiry_cleanup(self):
        now = datetime(2026, 12, 31, tzinfo=timezone.utc)
        with patch("app.services.api_service._utcnow", return_value=now), patch.dict(
            os.environ, {"EXTRACTION_DRAFT_TTL_SECONDS": "60"},
        ):
            body = self._save_payload()
            expired = self._save_payload()
            # Treat the successful response as lost and retry with the same payload later.
            self.assertEqual(self.client.post("/api/visits", json=body).status_code, 201)

        with patch("app.services.api_service._utcnow", return_value=now + timedelta(minutes=1)):
            response = self.client.post("/api/visits", json=expired)
            self.assertEqual(response.status_code, 410)
            self.assertEqual(response.json()["detail"]["code"], "draft_expired")
            with get_db() as db:
                row = db.execute("SELECT original_transcript, extracted_data, expires_at FROM extraction_drafts WHERE draft_id=?",
                                 (expired["draft_id"],)).fetchone()
                self.assertEqual(row["original_transcript"], expired["visit"]["transcript"])
                self.assertIsNotNone(row["extracted_data"])
                self.assertEqual(datetime.fromisoformat(row["expires_at"]), now + timedelta(minutes=1))
            self._save_payload()  # Normal extraction runs the cleanup.
            retry = self.client.post("/api/visits", json=body)
            self.assertEqual(retry.status_code, 409)
            self.assertEqual(retry.json()["detail"]["code"], "draft_consumed")
            self.assertEqual(self.client.post("/api/visits", json=expired).status_code, 404)
            with get_db() as db:
                marker = db.execute("""SELECT original_transcript, extracted_data, unresolved_fields, saved_visit_id
                                     FROM extraction_drafts WHERE draft_id=?""", (body["draft_id"],)).fetchone()
                self.assertEqual(tuple(marker)[:3], (None, None, None))
                visit = db.execute("SELECT transcript FROM visits WHERE id=?", (marker["saved_visit_id"],)).fetchone()
                self.assertEqual(visit["transcript"], body["visit"]["transcript"])
                self.assertIsNone(db.execute("SELECT 1 FROM extraction_drafts WHERE draft_id=?",
                                             (expired["draft_id"],)).fetchone())
        self.assertEqual(self._saved_counts(), (1, 1, 2))

        with patch("app.services.api_service._utcnow", return_value=now + timedelta(days=7, seconds=1)):
            self.assertEqual(self.client.post("/api/visits", json=body).status_code, 409)
            self._save_payload()
            self.assertEqual(self.client.post("/api/visits", json=body).status_code, 404)
        self.assertEqual(self._saved_counts(), (1, 1, 2))

    def test_second_followup_write_failure_rolls_back_then_retry_saves_once(self):
        body = self._save_payload()
        with get_db() as db:
            original = dict(db.execute("SELECT * FROM extraction_drafts WHERE draft_id=?",
                                       (body["draft_id"],)).fetchone())
            db.execute("""CREATE TRIGGER fail_second_followup BEFORE INSERT ON followups
                          WHEN NEW.reason = 'Second checkup'
                          BEGIN SELECT RAISE(ABORT, 'test failure'); END""")
        with TestClient(app, raise_server_exceptions=False) as client:
            failed = client.post("/api/visits", json=body)
        self.assertEqual(failed.status_code, 500)
        self.assertEqual(self._saved_counts(), (0, 0, 0))
        with get_db() as db:
            restored = dict(db.execute("SELECT * FROM extraction_drafts WHERE draft_id=?",
                                       (body["draft_id"],)).fetchone())
            self.assertEqual(restored, original)
            db.execute("DROP TRIGGER fail_second_followup")

        saved = self.client.post("/api/visits", json=body)
        self.assertEqual(saved.status_code, 201, saved.text)
        self.assertEqual(len(saved.json()["followups"]), 2)
        self.assertEqual(self.client.post("/api/visits", json=body).status_code, 409)
        self.assertEqual(self._saved_counts(), (1, 1, 2))

    def test_invalid_saved_response_rolls_back_draft_and_legacy_saves(self):
        body = self._save_payload()
        with get_db() as db:
            db.execute("""CREATE TRIGGER corrupt_saved_timestamp AFTER INSERT ON visits
                          BEGIN UPDATE visits SET created_at='invalid' WHERE id=NEW.id; END""")
        legacy = {key: value for key, value in body.items() if key != "draft_id"}
        with TestClient(app, raise_server_exceptions=False) as client:
            for payload in (body, legacy):
                with self.subTest(has_draft="draft_id" in payload):
                    response = client.post("/api/visits", json=payload)
                    self.assertEqual(response.status_code, 500)
                    self.assertEqual(self._saved_counts(), (0, 0, 0))
        with get_db() as db:
            row = db.execute("SELECT consumed_at, saved_visit_id FROM extraction_drafts WHERE draft_id=?",
                             (body["draft_id"],)).fetchone()
            self.assertEqual(tuple(row), (None, None))

    def test_nonfinite_observations_cannot_be_saved(self):
        body = self._save_payload()
        body["visit"]["observations"]["extra"] = {"value": float("inf")}
        with TestClient(app, raise_server_exceptions=False) as client:
            response = client.post("/api/visits", content=json.dumps(body),
                                   headers={"Content-Type": "application/json"})
        self.assertEqual(self._saved_counts(), (0, 0, 0))
        self.assertEqual(response.status_code, 400)
        del body["visit"]["observations"]["extra"]
        self.assertEqual(self.client.post("/api/visits", json=body).status_code, 201)

    def test_commit_failure_rolls_back_visit_and_draft_claim(self):
        body = self._save_payload()
        with get_db() as db:
            db.execute("""CREATE TABLE test_deferred_constraint (
                          visit_id INTEGER REFERENCES visits(id) DEFERRABLE INITIALLY DEFERRED)""")
            db.execute("""CREATE TRIGGER fail_visit_commit AFTER INSERT ON visits
                          BEGIN INSERT INTO test_deferred_constraint VALUES (-1); END""")
        with TestClient(app, raise_server_exceptions=False) as client:
            response = client.post("/api/visits", json=body)
        self.assertEqual(response.status_code, 500)
        self.assertEqual(self._saved_counts(), (0, 0, 0))
        with get_db() as db:
            row = db.execute("SELECT consumed_at, saved_visit_id FROM extraction_drafts WHERE draft_id=?",
                             (body["draft_id"],)).fetchone()
            self.assertEqual(tuple(row), (None, None))

    def test_strict_mode_requires_draft_id_without_client_override(self):
        with patch.dict(os.environ, {"REQUIRE_EXTRACTION_DRAFT": "true"}):
            response = self.client.post("/api/visits", json={
                "visit": {"beneficiary_name": "Synthetic Anita", "visit_date": "2026-11-28",
                          "transcript": "Synthetic note"}, "confirmed": True, "create_beneficiary": True,
                "require_draft": False,
            })
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["detail"]["code"], "draft_required")

    def test_extraction_validation_error(self):
        response = self.client.post("/api/visits/extract", json={"transcript": " "})
        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
