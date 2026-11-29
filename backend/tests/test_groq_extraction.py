import json
import logging
import os
from datetime import date
from types import ModuleType, SimpleNamespace
import unittest
from unittest.mock import Mock, patch

from app.models import Language, VisitExtractionRequest
from app.services import extraction_service, groq_extraction_service


class GroqExtractionTests(unittest.TestCase):
    def setUp(self):
        self.environment = patch.dict(os.environ, {
            "AI_ENABLED": "true",
            "GROQ_API_KEY": "synthetic-test-key",
            "GROQ_MODEL": "openai/gpt-oss-20b",
            "AI_TIMEOUT_SECONDS": "2.5",
        }, clear=False)
        self.environment.start()

    def tearDown(self):
        self.environment.stop()

    def test_valid_supported_groq_candidate_updates_ai_metadata(self):
        raw = json.dumps({
            "beneficiary_name": "मीरा",
            "evidence": {"beneficiary_name": "लाभार्थी का नाम मीरा है"},
        }, ensure_ascii=False)
        with patch.object(groq_extraction_service, "_request_json", return_value=raw):
            result = extraction_service.extract_visit(VisitExtractionRequest(
                transcript="लाभार्थी का नाम मीरा है, उम्र २४", language="hi-IN",
            ), today=date(2026, 11, 28))
        self.assertEqual(result.mode, "ai")
        self.assertFalse(result.is_demo_mode)
        self.assertEqual(result.extracted_data.beneficiary_name, "मीरा")
        self.assertEqual(result.extraction_source, "groq")
        self.assertEqual(result.field_sources["beneficiary_name"], "groq")
        self.assertEqual(result.field_sources["age"], "deterministic")
        self.assertEqual(result.field_evidence["beneficiary_name"], "लाभार्थी का नाम मीरा है")
        self.assertEqual(result.field_status["beneficiary_name"].value, "stated")
        self.assertNotIn("beneficiary_name", result.missing_fields)

    def test_valid_ai_result_reports_ai_mode_even_when_matching_deterministic_values(self):
        raw = json.dumps({
            "beneficiary_name": "Anita",
            "age": 26,
            "evidence": {"beneficiary_name": "Anita", "age": "age 26"},
        })
        with patch.object(groq_extraction_service, "_request_json", return_value=raw):
            result = extraction_service.extract_visit(VisitExtractionRequest(
                transcript="Anita, age 26",
            ), today=date(2026, 11, 28))
        self.assertEqual(result.mode, "ai")
        self.assertFalse(result.is_demo_mode)

    def test_missing_key_uses_demo_without_request(self):
        with patch.dict(os.environ, {"GROQ_API_KEY": ""}), patch.object(
            groq_extraction_service, "_request_json"
        ) as request:
            result = extraction_service.extract_visit(VisitExtractionRequest(transcript="BP 120/80"))
        request.assert_not_called()
        self.assertEqual(result.mode, "demo")
        self.assertTrue(result.is_demo_mode)

    def test_ai_can_be_disabled_even_when_key_is_present(self):
        with patch.dict(os.environ, {"AI_ENABLED": "false"}), patch.object(
            groq_extraction_service, "_request_json"
        ) as request:
            result = extraction_service.extract_visit(VisitExtractionRequest(transcript="BP 120/80"))
        request.assert_not_called()
        self.assertEqual(result.mode, "demo")

    def test_missing_sdk_falls_back_without_breaking_keyless_mode(self):
        with self.assertLogs(groq_extraction_service._LOGGER, level="WARNING") as logs:
            with patch.dict("sys.modules", {"groq": None}):
                candidate = groq_extraction_service.get_candidate(
                    "synthetic transcript", language=Language.en_IN, visit_date=date(2026, 11, 28),
                )
        self.assertIsNone(candidate)
        message = " ".join(logs.output)
        self.assertIn("reason=sdk_missing", message)
        self.assertNotIn("synthetic transcript", message)
        self.assertNotIn("synthetic-test-key", message)

    def test_malformed_json_timeout_and_rate_limit_fall_back(self):
        fake_rate_limit = type("RateLimitError", (Exception,), {"status_code": 429})("rate limited")
        for failure in (ValueError("invalid JSON"), TimeoutError("timeout"), fake_rate_limit):
            with self.subTest(failure=type(failure).__name__), patch.object(
                groq_extraction_service, "_request_json", side_effect=failure
            ):
                result = extraction_service.extract_visit(VisitExtractionRequest(transcript="BP 120/80"))
                self.assertEqual(result.mode, "demo")
                self.assertTrue(result.is_demo_mode)

    def test_provider_error_log_never_contains_exception_details(self):
        with self.assertLogs(groq_extraction_service._LOGGER, level="WARNING") as logs:
            with patch.object(groq_extraction_service, "_request_json", side_effect=RuntimeError("synthetic-test-key")):
                candidate = groq_extraction_service.get_candidate(
                    "synthetic transcript", Language.en_IN, date(2026, 11, 28),
                )
        self.assertIsNone(candidate)
        message = " ".join(logs.output)
        self.assertIn("reason=provider_error", message)
        self.assertNotIn("synthetic-test-key", message)

    def test_unsubstantiated_ai_value_falls_back(self):
        raw = json.dumps({
            "beneficiary_name": "Invented Name",
            "evidence": {"beneficiary_name": "the patient visited"},
        })
        with self.assertLogs(extraction_service._LOGGER, level="WARNING") as logs:
            with patch.object(groq_extraction_service, "_request_json", return_value=raw):
                result = extraction_service.extract_visit(VisitExtractionRequest(transcript="A patient visited today safely"))
        self.assertEqual(result.mode, "demo")
        self.assertIsNone(result.extracted_data.beneficiary_name)
        message = " ".join(logs.output)
        self.assertIn("reason=unsupported_evidence", message)
        self.assertNotIn("Invented Name", message)
        self.assertNotIn("synthetic-test-key", message)

    def test_pydantic_schema_failure_falls_back(self):
        with patch.object(groq_extraction_service, "_request_json", return_value='{"unknown_field": "x"}'):
            result = extraction_service.extract_visit(VisitExtractionRequest(transcript="BP 120/80"))
        self.assertEqual(result.mode, "demo")
        self.assertEqual(result.extracted_data.observations["systolic_bp"], 120)

    def test_ai_detected_disagreement_becomes_uncertain_blocker(self):
        raw = json.dumps({
            "age": 27,
            "evidence": {"age": "corrected age 27"},
        })
        with patch.object(groq_extraction_service, "_request_json", return_value=raw):
            result = extraction_service.extract_visit(VisitExtractionRequest(
                transcript="Anita, age 26, corrected age 27",
            ), today=date(2026, 11, 28))
        self.assertEqual(result.mode, "ai")
        self.assertIsNone(result.extracted_data.age)
        self.assertIn("age", result.missing_fields)
        self.assertEqual(result.field_status["age"].value, "uncertain")

    def test_ai_cannot_clear_existing_deterministic_conflict(self):
        raw = json.dumps({
            "systolic_bp": 130,
            "diastolic_bp": 85,
            "evidence": {
                "observations.systolic_bp": "BP 130/85",
                "observations.diastolic_bp": "BP 130/85",
            },
        })
        with patch.object(groq_extraction_service, "_request_json", return_value=raw):
            result = extraction_service.extract_visit(VisitExtractionRequest(
                transcript="Anita, BP 120/80, actually BP 130/85",
            ), today=date(2026, 11, 28))
        self.assertEqual(result.mode, "ai")
        self.assertNotIn("systolic_bp", result.extracted_data.observations)
        self.assertIn("observations.blood_pressure", result.missing_fields)

    def test_ai_adds_only_evidenced_completed_service(self):
        raw = json.dumps({
            "services": ["folic_acid_tablets"],
            "evidence": {"services.folic_acid_tablets": "IFA tablets given"},
        })
        with patch.object(groq_extraction_service, "_request_json", return_value=raw):
            result = extraction_service.extract_visit(VisitExtractionRequest(
                transcript="Anita, IFA tablets given",
            ), today=date(2026, 11, 28))
        self.assertEqual(result.mode, "ai")
        self.assertIn("folic_acid_tablets", result.extracted_data.services)
        self.assertEqual(result.field_status["services.folic_acid_tablets"].value, "stated")

    def test_ai_cannot_mark_planned_or_negated_service_as_given(self):
        raw = json.dumps({
            "services": ["vaccination"],
            "evidence": {"services.vaccination": "vaccination not given"},
        })
        with patch.object(groq_extraction_service, "_request_json", return_value=raw):
            result = extraction_service.extract_visit(VisitExtractionRequest(
                transcript="Anita, vaccination not given",
            ), today=date(2026, 11, 28))
        self.assertEqual(result.mode, "demo")
        self.assertNotIn("vaccination", result.extracted_data.services)
        self.assertEqual(result.extracted_data.observations["vaccination_status"], "not_given")

    def test_ai_evidence_cannot_omit_service_qualifiers(self):
        for clause in (
            "vaccination given tomorrow", "no vaccination given", "vaccination given?",
            "vaccination given nahi thi",
        ):
            with self.subTest(clause=clause), patch.object(
                groq_extraction_service, "_request_json", return_value=json.dumps({
                    "services": ["vaccination"],
                    "evidence": {"services.vaccination": "vaccination given"},
                }),
            ):
                result = extraction_service.extract_visit(VisitExtractionRequest(transcript=f"Anita, {clause}"))
                self.assertEqual(result.extraction_source, "deterministic")
                self.assertNotIn("vaccination", result.extracted_data.services)
                self.assertNotIn("services.vaccination", result.field_evidence)

    def test_ai_cannot_clip_past_tense_from_hinglish_followup_evidence(self):
        raw = json.dumps({"followups": [{
            "due_date": "2026-12-29", "reason": "Follow-up", "evidence": "follow-up kal",
        }]})
        with patch.object(groq_extraction_service, "_request_json", return_value=raw):
            result = extraction_service.extract_visit(VisitExtractionRequest(
                transcript="Anita, follow-up kal hua tha.", language="hi-IN", visit_date="2026-12-28",
            ))
        self.assertEqual(result.mode, "demo")
        self.assertEqual(result.extracted_data.followups, [])

    def test_ai_asr_evidence_must_quote_original_words_and_keep_ambiguity(self):
        for transcript, quote, expected_mode, expected_value in (
            ("Anita, bee pee 120/80.", "BP 120/80", "demo", 120),
            ("Anita, bee pee 120/80.", "bee pee 120/80", "ai", 120),
            ("Anita, bee pee 120/80 or 135/90.", "bee pee 120/80", "demo", None),
        ):
            raw = json.dumps({
                "systolic_bp": 120, "diastolic_bp": 80,
                "evidence": {"observations.systolic_bp": quote, "observations.diastolic_bp": quote},
            })
            with self.subTest(transcript=transcript), patch.object(
                groq_extraction_service, "_request_json", return_value=raw,
            ):
                result = extraction_service.extract_visit(VisitExtractionRequest(transcript=transcript))
                self.assertEqual(result.mode, expected_mode)
                self.assertEqual(result.extracted_data.observations.get("systolic_bp"), expected_value)

    def test_ai_cannot_use_unrelated_numbers_or_reword_transcript_evidence(self):
        for transcript, candidate in (
            ("Anita, age 26 and 27 visits", {"age": 27, "evidence": {"age": "age 26 and 27 visits"}}),
            ("Anita, age 26", {"age": 26, "evidence": {"age": "Age 26"}}),
            ("Anita, temperature 98 Fahrenheit and 37 visits Celsius", {
                "temperature_celsius": 37,
                "evidence": {"observations.temperature_celsius": "temperature 98 Fahrenheit and 37 visits Celsius"},
            }),
            ("Anita, BP 120/80", {
                "systolic_bp": 120,
                "evidence": {"observations.systolic_bp": "BP 120/80"},
            }),
        ):
            with self.subTest(transcript=transcript), patch.object(
                groq_extraction_service, "_request_json", return_value=json.dumps(candidate),
            ):
                result = extraction_service.extract_visit(VisitExtractionRequest(transcript=transcript))
                self.assertEqual(result.extraction_source, "deterministic")

    def test_ai_cannot_invent_a_bp_conflict(self):
        candidate = {
            "conflicts": [{
                "field": "observations.blood_pressure",
                "values": ["120/80", "130/85"],
                "evidence": ["BP 120/80", "age 30"],
            }],
        }
        with patch.object(groq_extraction_service, "_request_json", return_value=json.dumps(candidate)):
            result = extraction_service.extract_visit(VisitExtractionRequest(transcript="Anita, BP 120/80, age 30"))
        self.assertEqual(result.mode, "demo")
        self.assertNotIn("observations.blood_pressure", result.missing_fields)
        self.assertEqual(result.field_evidence["observations.systolic_bp"], "BP 120/80")


    def test_official_sdk_call_uses_configured_model_and_timeout(self):
        completion = SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content='{}'))])
        create = Mock(return_value=completion)
        client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
        groq_module = ModuleType("groq")
        groq_module.Groq = Mock(return_value=client)
        with patch.dict("sys.modules", {"groq": groq_module}):
            content = groq_extraction_service._request_json("synthetic transcript", "en-IN", date(2026, 11, 28))
        self.assertEqual(content, "{}")
        groq_module.Groq.assert_called_once_with(api_key="synthetic-test-key", timeout=2.5, max_retries=0)
        call = create.call_args.kwargs
        self.assertEqual(call["model"], "openai/gpt-oss-20b")
        self.assertEqual(call["response_format"], {"type": "json_object"})
        self.assertFalse(call["include_reasoning"])
        self.assertIn("synthetic transcript", call["messages"][1]["content"])

    def test_sdk_debug_does_not_log_transcript(self):
        sdk_logger = logging.getLogger("groq._base_client")
        previous_level = sdk_logger.level
        sdk_logger.setLevel(logging.DEBUG)
        self.addCleanup(sdk_logger.setLevel, previous_level)
        marker = "fictional SDK debug sentinel"

        def create(**options):
            sdk_logger.debug("Request options: %s", options)
            return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="{}"))])

        client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
        groq_module = ModuleType("groq")
        groq_module.Groq = Mock(return_value=client)
        with patch.dict("sys.modules", {"groq": groq_module}), self.assertNoLogs(sdk_logger, level="DEBUG"):
            result = groq_extraction_service._request_json(marker, "en-IN", date(2026, 11, 28))
        self.assertEqual(result, "{}")

    def test_groq_model_can_be_overridden(self):
        completion = SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content='{}'))])
        create = Mock(return_value=completion)
        client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
        groq_module = ModuleType("groq")
        groq_module.Groq = Mock(return_value=client)
        with patch.dict(os.environ, {"GROQ_MODEL": "custom/test-model"}), patch.dict(
            "sys.modules", {"groq": groq_module}
        ):
            groq_extraction_service._request_json("synthetic transcript", "en-IN", date(2026, 11, 28))
        self.assertEqual(create.call_args.kwargs["model"], "custom/test-model")
        self.assertNotIn("include_reasoning", create.call_args.kwargs)


if __name__ == "__main__":
    unittest.main()
