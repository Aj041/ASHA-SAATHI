"""Run the synthetic extraction benchmark outside the unit test suite."""

import argparse
from collections import Counter
from dataclasses import dataclass
import json
import logging
import os
from pathlib import Path
import sys
from time import monotonic, sleep
import unicodedata

from dotenv import load_dotenv

from app.models import VisitExtractionRequest
from app.services.extraction_service import _extract_deterministic, extract_visit


HERE = Path(__file__).resolve().parent
FIELDS = (
    "beneficiary_id", "beneficiary_name", "age", "category", "village",
    "systolic_bp", "diastolic_bp", "weight_kg", "temperature_celsius",
    "pregnancy_month", "pregnancy_weeks", "vaccination_status",
)
SERVICES = {
    "iron_tablets", "folic_acid_tablets", "vaccination", "weight_measured",
    "blood_pressure_measured", "counselling", "home_visit",
}


@dataclass
class Result:
    case: dict
    fields: dict
    services: set
    dates: set
    mode: str
    fallback_reason: str | None

    @property
    def expected_fields(self):
        return self.case["expected"]["fields"]

    @property
    def field_errors(self):
        return {
            key: (self.expected_fields.get(key), self.fields[key])
            for key in FIELDS
            if comparable(self.expected_fields.get(key)) != comparable(self.fields[key])
        }

    @property
    def service_fp(self):
        return self.services - set(self.case["expected"]["services"])

    @property
    def service_fn(self):
        return set(self.case["expected"]["services"]) - self.services

    @property
    def expected_dates(self):
        return set(self.case["expected"]["followup_dates"])


def comparable(value):
    if isinstance(value, str):
        return " ".join(unicodedata.normalize("NFC", value).casefold().split())
    return value


def load_cases():
    cases = [json.loads(line) for line in (HERE / "transcripts.jsonl").read_text(encoding="utf-8").splitlines()]
    groups = Counter(case["group"] for case in cases)
    if len(cases) != 40 or len({case["id"] for case in cases}) != 40 or groups != {
        "English": 8, "Hindi": 8, "Kannada": 8, "Hinglish": 8, "Kanglish": 8,
    }:
        raise ValueError("Expected 40 unique cases, eight per language group")
    for case in cases:
        expected = case["expected"]
        if expected["fields"].keys() - set(FIELDS) or set(expected["services"]) - SERVICES:
            raise ValueError(f"Unknown gold field or service in {case['id']}")
    return cases


class FallbackLog(logging.Handler):
    reason = None

    def emit(self, record):
        prefix = "Groq extraction fallback reason="
        message = record.getMessage()
        if message.startswith(prefix):
            self.reason = message[len(prefix):].split()[0]


def evaluate(cases, extract, *, provider=False, interval=0):
    results = {}
    last_start = None
    logger = logging.getLogger("app.services")
    capture = FallbackLog()
    if provider:
        logger.addHandler(capture)
    try:
        # Rotate through languages so throttling early in a run doesn't select
        # only one language for the accepted-provider subset.
        order = sorted(cases, key=lambda case: case["id"].rsplit("-", 1)[1]) if provider else cases
        for i, case in enumerate(order, 1):
            if provider and last_start is not None:
                sleep(max(0, interval - (monotonic() - last_start)))
            request = VisitExtractionRequest(**{key: case[key] for key in ("transcript", "language", "visit_date")})
            capture.reason = None
            last_start = monotonic()
            response = extract(request)
            data = response.extracted_data.model_dump(mode="json")
            fields = {key: data.get(key, data["observations"].get(key)) for key in FIELDS}
            results[case["id"]] = Result(
                case, fields, set(data["services"]), {item["due_date"] for item in data["followups"]},
                response.mode, capture.reason,
            )
            if provider and (i % 5 == 0 or i == len(cases)):
                print(f"Groq-enabled evaluation: {i}/{len(cases)}", file=sys.stderr, flush=True)
    finally:
        if provider:
            logger.removeHandler(capture)
    return [results[case["id"]] for case in cases]

def ratio(numerator, denominator):
    return f"{numerator}/{denominator} ({numerator / denominator:.1%})" if denominator else "N/A"


def metrics(results):
    errors = sum(len(r.field_errors) for r in results)
    gold_fields = sum(len(r.expected_fields) for r in results)
    stated_errors = sum(sum(key in r.expected_fields for key in r.field_errors) for r in results)
    field_slots = len(FIELDS) * len(results)
    expected_services = sum(len(r.case["expected"]["services"]) for r in results)
    false_positives = sum(len(r.service_fp) for r in results)
    expected_dates = sum(len(r.expected_dates) for r in results)
    return (
        str(len(results)),
        ratio(field_slots - errors, field_slots),
        ratio(gold_fields - stated_errors, gold_fields),
        ratio(errors - stated_errors, field_slots - gold_fields),
        ratio(false_positives, len(SERVICES) * len(results) - expected_services),
        ratio(expected_services - sum(len(r.service_fn) for r in results), expected_services),
        ratio(sum(r.dates == r.expected_dates for r in results), len(results)),
        ratio(sum(len(r.dates & r.expected_dates) for r in results), expected_dates),
        str(sum(len(r.dates - r.expected_dates) for r in results)),
    )


def table(headers, rows):
    return [
        "| " + " | ".join(headers) + " |",
        "| " + " | ".join("---" for _ in headers) + " |",
        *("| " + " | ".join(row) + " |" for row in rows),
    ]


def display(value):
    return "∅" if value is None else str(value)


def failures(result):
    entries = [
        f"{field} {display(expected)} → {display(actual)}"
        for field, (expected, actual) in result.field_errors.items()
    ]
    entries.extend(f"extra service {service}" for service in sorted(result.service_fp))
    entries.extend(f"missed service {service}" for service in sorted(result.service_fn))
    if result.expected_dates != result.dates:
        expected = ", ".join(sorted(result.expected_dates)) or "∅"
        actual = ", ".join(sorted(result.dates)) or "∅"
        entries.append(f"follow-up dates {expected} → {actual}")
    return "; ".join(entries)


def report(baseline, with_groq, groq_status):
    runs = [("Deterministic", baseline)]
    lines = [
        "# Synthetic extraction evaluation", "",
        "The 40 fixtures contain eight transcripts per language group and use fixed visit dates. "
        "Gold labels represent the intended synthetic dictation, including recoverable ASR errors. "
        "Missing, conflicting, and unsupported values are expected to be blank.", "",
        groq_status, "",
    ]
    if with_groq is not None:
        runs.append(("Groq enabled, including fallbacks", with_groq))
        accepted_ids = {r.case["id"] for r in with_groq if r.mode == "ai"}
        fallback_ids = [r.case["id"] for r in with_groq if r.mode != "ai"]
        lines.extend([
            f"Groq output was accepted for {len(accepted_ids)}/{len(with_groq)} cases. "
            f"Fallback cases ({len(fallback_ids)}) "
            + (", ".join(fallback_ids) if fallback_ids else "none") + ".", "",
        ])
        reasons = Counter(r.fallback_reason or "unknown" for r in with_groq if r.mode != "ai")
        if reasons:
            lines.extend(["Fallback reasons " + ", ".join(
                f"{reason} ({count})" for reason, count in reasons.most_common()
            ) + ".", ""])
        if accepted_ids:
            lines.extend(["Accepted cases " + ", ".join(sorted(accepted_ids)) + ".", ""])
            runs.extend([
                ("Deterministic, paired subset", [r for r in baseline if r.case["id"] in accepted_ids]),
                ("Groq-accepted subset", [r for r in with_groq if r.case["id"] in accepted_ids]),
            ])
    headers = ("Run", "Cases", "Field exact", "Stated fields correct", "Absent fields filled",
               "Service FPR", "Service recall", "Follow-up set exact", "Gold dates recovered", "Extra dates")
    lines.extend(table(headers, [(name, *metrics(results)) for name, results in runs]))
    lines.extend([
        "", "Field exact includes missing slots. Stated fields correct uses only nonblank gold fields. "
        "Absent fields filled is an error rate. Service FPR uses all gold-negative case–service pairs "
        "across the seven supported services. Follow-up set exact includes empty sets. "
        "Gold dates recovered is exact-date recall on labeled dates.", "",
        "## Field breakdown", "",
    ])
    end_to_end = runs[:2] if with_groq is not None else runs[:1]
    field_rows = []
    for name, results in end_to_end:
        for key in FIELDS:
            errors = sum(key in r.field_errors for r in results)
            gold = sum(key in r.expected_fields for r in results)
            correct_stated = sum(key in r.expected_fields and key not in r.field_errors for r in results)
            field_rows.append((name, key, ratio(len(results) - errors, len(results)), ratio(correct_stated, gold)))
    lines.extend(table(("Run", "Field", "Exact", "Stated correct"), field_rows))
    lines.extend(["", "## Language breakdown", ""])
    group_rows = [
        (f"{name} / {group}", *metrics([r for r in results if r.case["group"] == group]))
        for name, results in end_to_end
        for group in dict.fromkeys(r.case["group"] for r in results)
    ]
    lines.extend(table(headers, group_rows))
    lines.extend(["", "## Case failures", "",
                  "Values are shown as expected → actual. Case IDs refer to the fixture file.", ""])
    failure_rows = []
    for i, result in enumerate(baseline):
        baseline_errors = failures(result)
        groq_errors = failures(with_groq[i]) if with_groq is not None else ""
        if baseline_errors or groq_errors:
            row = (result.case["id"], ", ".join(result.case["tags"]), baseline_errors or "—")
            failure_rows.append((*row, groq_errors or "—") if with_groq is not None else row)
    failure_headers = ("Case", "Coverage", "Deterministic")
    if with_groq is not None:
        failure_headers += ("Groq enabled",)
    lines.extend(table(failure_headers, failure_rows) if failure_rows else ["No scored failures."])
    return "\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--groq", action="store_true", help="Enable live Groq calls on synthetic data only")
    parser.add_argument("--groq-interval", type=float, default=0,
                        help="Minimum seconds between Groq request starts to spread API usage")
    parser.add_argument("--output", type=Path, help="Write Markdown report to this path")
    args = parser.parse_args()
    if not 0 <= args.groq_interval <= 60:
        parser.error("--groq-interval must be between 0 and 60 seconds")
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    logging.basicConfig(level=logging.WARNING)
    cases = load_cases()
    baseline = evaluate(cases, _extract_deterministic)
    with_groq = None
    groq_status = "Groq was not requested."
    if args.groq:
        load_dotenv(HERE.parent / ".env")
        if os.getenv("GROQ_API_KEY", "").strip():
            os.environ["AI_ENABLED"] = "true"
            model = os.getenv("GROQ_MODEL", "").strip() or "openai/gpt-oss-20b"
            groq_status = (f"Live Groq evaluation used model {model} with a minimum of "
                           f"{args.groq_interval:g} seconds between request starts.")
            with_groq = evaluate(cases, extract_visit, provider=True, interval=args.groq_interval)
        else:
            groq_status = "Groq was requested but skipped because GROQ_API_KEY was missing."
    output = report(baseline, with_groq, groq_status)
    if args.output:
        args.output.write_text(output, encoding="utf-8")
    else:
        print(output, end="")


if __name__ == "__main__":
    main()

