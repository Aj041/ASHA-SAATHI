"""Keyless, rule-based transcript extraction for explicitly stated visit details."""

from datetime import date, datetime, timedelta
import logging
import re
import unicodedata
from zoneinfo import ZoneInfo
from typing import Any

from pydantic import ValidationError

from app.models import (
    ExtractionFieldStatus, ExtractionResponse, FollowupDraft, StructuredVisitDraft,
    VisitExtractionRequest,
)
from app.services.clarification_service import clarifications
from app.services import groq_extraction_service
from app.services.normalization_service import normalize_transcript, number_value, replace_number_words


_INDIA = ZoneInfo("Asia/Kolkata")
_WORD_NUMBER = r"[\w]+(?:[\s-]+[\w]+){0,2}"
_NORMALIZED_NUMBER = r"\d+(?:[ -]\d+)?"
_LOGGER = logging.getLogger(__name__)


def _number(raw: str) -> int | float | None:
    return number_value(raw)


def _unicode_name(raw: str) -> str | None:
    """Extract a leading comma-delimited name while preserving Unicode marks."""
    text = unicodedata.normalize("NFC", normalize_transcript(raw))
    head = text.split(",", 1)[0].strip(" .;:")
    head = re.sub(r"^baby\s+", "", head, flags=re.IGNORECASE)
    tokens = head.split()
    valid_tokens = bool(tokens) and len(tokens) <= 3 and all(
        any(unicodedata.category(char).startswith("L") for char in token)
        and all(unicodedata.category(char).startswith(("L", "M")) or char in "'-" for char in token)
        for token in tokens
    )
    candidate = " ".join(tokens)
    generic_prefixes = (
        "a pregnant", "pregnant", "newborn", "new born", "postpartum", "child", "woman", "baby",
        "blood pressure", "bp", "रक्तचाप", "रक्तदाब", "ರಕ್ತದ ಒತ್ತಡ", "ನವಜಾತ", "ಮಗು",
        "ಗರ್ಭಿಣಿ", "ಬच्चा", "बच्चा", "नवजात", "गर्भवती", "महिला",
    )
    if valid_tokens and not candidate.casefold().startswith(generic_prefixes):
        return candidate
    return None


def _name(raw: str) -> str | None:
    unicode_candidate = _unicode_name(raw)
    if unicode_candidate:
        return unicode_candidate
    text = normalize_transcript(raw)
    generic = re.compile(r"^(?:a\s+)?(?:pregnant|new\s*-?\s*born|postpartum|child|woman|baby|ರಕ್ತದ|ನವಜಾತ|ಮಗು|ಗರ್ಭಿಣಿ|बच्चा|नवजात|गर्भवती|महिला)\b", re.I | re.UNICODE)
    patterns = [
        r"^\s*(?:baby\s+)?([\w'-]+(?:\s+[\w'-]+){0,2})\s*,",
        r"\b(?:name is|beneficiary is)\s+([\w'-]+(?:\s+[\w'-]+){0,2})",
    ]
    for pattern in patterns:
        match = re.search(pattern, text, flags=re.IGNORECASE | re.UNICODE)
        if match:
            candidate = match.group(1).strip(" ,.;:")
            if candidate.casefold() not in {"blood pressure", "bp", "रक्तचाप", "ರಕ್ತದ ಒತ್ತಡ"} and not generic.search(candidate):
                # Retain the user's spelling/case from the source transcript.
                source_match = re.search(re.escape(candidate), raw, flags=re.IGNORECASE)
                if source_match:
                    candidate = source_match.group(0)
                return candidate
    # A name immediately before a supported descriptor can be spoken without a comma.
    markers = r"\s+(?=(?:age\b|is pregnant\b|pregnant\b|newborn\b|ತಿಂಗಳು|गर्भवती|गर्भवती|ವಯಸ್ಸು))"
    match = re.match(r"\s*([A-Za-z][A-Za-z'-]*(?:\s+[A-Za-z][A-Za-z'-]*){0,2})" + markers, text, re.I)
    if match:
        candidate = match.group(1).strip()
        if candidate.casefold() not in {"blood pressure", "blood", "weight", "temperature"}:
            return candidate
    return None


def _extract_age(text: str) -> tuple[int | None, bool]:
    patterns = [
        rf"\bage\s*(?:is\s*)?({_WORD_NUMBER})\b",
        rf"\b({_WORD_NUMBER})\s*[- ]year[- ]old\b",
        rf"(?:उम्र|आयु)\s*({_WORD_NUMBER})",
        rf"(?:ವಯಸ್ಸು|ವರ್ಷದ)\s*({_WORD_NUMBER})",
        rf"({_WORD_NUMBER})\s*(?:ವರ್ಷದ|वर्ष की उम्र)",
    ]
    for pattern in patterns:
        match = re.search(pattern, text, re.I | re.UNICODE)
        if match:
            value = _number(match.group(1))
            if isinstance(value, (int, float)) and float(value).is_integer():
                return (int(value), False) if 0 <= value <= 120 else (None, True)
            return None, True
    return None, False


def _extract_category(text: str) -> str | None:
    if re.search(r"\b(pregnan\w*|गर्भवती|गर्भावस्था|ಗರ್ಭಿಣಿ|ಗರ್ಭಧಾರಣೆ)\b", text, re.I):
        return "pregnant"
    if re.search(r"\b(new\s*-?\s*born|ನವಜಾತ|नवजात)\b", text, re.I):
        return "newborn"
    if re.search(r"\b(post[- ]delivery|postpartum|after delivery|ಪ್ರಸವದ ನಂತರ|ಪ್ರಸವಾನಂತರ|प्रसव के बाद)\b", text, re.I):
        return "postpartum"
    if re.search(r"\b(child|ಬಾಲಕ|ಮಗು|बच्चा|बच्ची)\b", text, re.I):
        return "child"
    return None


def _extract_village(text: str) -> str | None:
    match = re.search(r"(?:\bvillage\b|गांव|गाँव|ಗ್ರಾಮ|ಊರು)\s*(?:is|है|:)?\s*([^,;.]+)", text, re.I | re.UNICODE)
    if not match:
        return None
    value = match.group(1).strip()
    value = re.split(r"\b(?:age|pregnant|newborn|bp|blood pressure|weight|temperature|follow.?up|visit)\b|ಗರ್ಭಿಣಿ|ವಯಸ್ಸು|ತೂಕ|ಬಿಪಿ|ಮುಂದಿನ|गर्भवती|उम्र|वजन|बीपी|अगली", value, maxsplit=1, flags=re.I)[0].strip()
    return value or None


def _extract_beneficiary_id(text: str) -> int | None:
    match = re.search(r"(?:beneficiary\s+(?:id|number)|लाभार्थी\s+(?:आईडी|नंबर)|ಫಲಾನುಭವಿ\s+(?:ಐಡಿ|ಸಂಖ್ಯೆ))\s*[:#]?\s*(\d+)\b", text, re.I | re.UNICODE)
    if match:
        value = int(match.group(1))
        return value if value > 0 else None
    return None


def _extract_pregnancy(text: str) -> tuple[dict[str, int], list[str]]:
    result: dict[str, int] = {}
    invalid: list[str] = []
    pregnancy_words = r"pregnan\w*|ಗರ್ಭಿಣಿ|ಗರ್ಭಧಾರಣೆ|गर्भवती|गर्भावस्था"
    followup_words = r"follow.?up|checkup|next\s+(?:visit|checkup)|ಮುಂದಿನ\s+(?:ಭೇಟಿ|ಪರಿಶೀಲನೆ)|अगली\s+(?:जांच|भेंट)"

    def is_gestation_phrase(match: re.Match) -> bool:
        nearby = text[max(0, match.start() - 24):match.end() + 24]
        prefix = text[max(0, match.start() - 40):match.start()]
        is_pregnancy = re.search(pregnancy_words, nearby, re.I) is not None
        is_followup_interval = re.search(rf"(?:{followup_words})(?:\s+\w+){{0,3}}\s*$", prefix, re.I) is not None
        return is_pregnancy and not is_followup_interval

    month_patterns = [
        rf"({_WORD_NUMBER})\s*(?:months?|महिने|महीने|माह|ತಿಂಗಳು|ತಿಂಗಳ)(?:\s+(?:की|का|की|ಗರ್ಭಿಣಿ|गर्भवती|pregnant|ಆದ))?",
        rf"(?:गर्भावस्था|ಗರ್ಭಧಾರಣೆ)\s*(?:का|की)?\s*({_WORD_NUMBER})\s*(?:महीने|ತಿಂಗಳು)",
    ]
    for pattern in month_patterns:
        match = re.search(pattern, text, re.I | re.UNICODE)
        if match:
            if not is_gestation_phrase(match):
                continue
            value = _number(match.group(1))
            if isinstance(value, (int, float)) and float(value).is_integer() and 1 <= value <= 10:
                result["pregnancy_month"] = int(value)
            else:
                invalid.append("observations.pregnancy_month")
            break
    week_pattern = rf"({_WORD_NUMBER})\s*(?:weeks?|ವಾರಗಳು|ವಾರ|हफ्ते|सप्ताह)(?:\s+(?:pregnant|गर्भवती|ಗರ್ಭಿಣಿ))?"
    match = re.search(week_pattern, text, re.I | re.UNICODE)
    if match:
        if is_gestation_phrase(match):
            value = _number(match.group(1))
            if isinstance(value, (int, float)) and float(value).is_integer() and 1 <= value <= 45:
                result["pregnancy_weeks"] = int(value)
            else:
                invalid.append("observations.pregnancy_weeks")
    return result, invalid


def _extract_bp(text: str) -> tuple[dict[str, int] | None, list[str]]:
    start = r"(?:\bblood\s*pressure\b|\bbp\b|रक्तचाप|बीपी|ರಕ್ತದ\s*ಒತ್ತಡ|ಬಿಪಿ)"
    separator = r"(?:/|\bover\b|\bपर\b|ಮೇಲೆ|ಮತ್ತು)"
    pattern = rf"{start}\s*(?:is\s*|ಅಂದರೆ\s*|है\s*)?({_WORD_NUMBER})\s*{separator}\s*({_WORD_NUMBER})"
    readings = []
    for match in re.finditer(pattern, text, re.I | re.UNICODE):
        systolic, diastolic = _number(match.group(1)), _number(match.group(2))
        if (isinstance(systolic, (int, float)) and isinstance(diastolic, (int, float))
                and float(systolic).is_integer() and float(diastolic).is_integer()):
            readings.append((int(systolic), int(diastolic)))
    if not readings:
        partial = rf"{start}\s*(?:is\s*|ಅಂದರೆ\s*|है\s*)?({_WORD_NUMBER})(?:\s*(?:/|\bover\b|\bपर\b|ಮೇಲೆ|ಮತ್ತು)\s*{_WORD_NUMBER})?"
        partial_match = re.search(partial, text, re.I | re.UNICODE)
        if partial_match and _number(partial_match.group(1)) is not None:
            return None, ["observations.blood_pressure"]
        return None, []
    if any(reading != readings[0] for reading in readings[1:]):
        return None, ["observations.blood_pressure"]
    systolic, diastolic = readings[0]
    if not (50 <= systolic <= 300 and 30 <= diastolic <= 200 and systolic > diastolic):
        return None, ["observations.blood_pressure"]
    return {"systolic_bp": systolic, "diastolic_bp": diastolic}, []


def _extract_measurement(text: str, labels: str, unit: str, key: str,
                         minimum: float, maximum: float, integer: bool = False
                         ) -> tuple[float | int | None, bool]:
    pattern = rf"(?:{labels})\s*(?:is\s*)?(\d+(?:\.\d+)?)\s*([\w°]+(?:\s+[\w°]+)?)?"
    matches = list(re.finditer(pattern, text, re.I | re.UNICODE))
    if not matches:
        return None, False
    values = []
    missing_unit = False
    accepted_units = {
        "kg": {"kg", "kgs", "kilogram", "kilograms", "ಕಿಲೋಗ್ರಾಂ", "ಕೆಜಿ", "किलो", "किलोग्राम", "किलोग्राम्स"},
        "c": {"c", "°c", "celsius", "degree celsius", "degrees celsius", "ಸೆಲ್ಸಿಯಸ್", "ಡಿಗ್ರಿ c", "सेल्सियस", "डिग्री सेल्सियस"},
    }[unit]
    for match in matches:
        value = _number(match.group(1))
        unit_value = (match.group(2) or "").casefold()
        if unit_value not in accepted_units:
            missing_unit = True
            continue
        if isinstance(value, (int, float)):
            values.append(float(value))
    if len(set(values)) > 1:
        return None, True
    if missing_unit:
        return None, True
    if not values:
        return None, False
    value = values[0]
    if not minimum <= value <= maximum:
        return None, True
    if integer:
        if not value.is_integer():
            return None, True
        return int(value), False
    return value, False


def _extract_services(text: str) -> tuple[list[str], dict[str, str], list[str]]:
    services: list[str] = []
    observations: dict[str, str] = {}
    conflicts: list[str] = []
    variants = {
        "iron_tablets": r"(?:iron\s+tablets?|ಐರನ್\s+ಮಾತ್ರೆ|ಕಬ್ಬಿಣದ\s+ಮಾತ್ರೆ|आयरन\s+की\s+गोली|लौह\s+गोली)",
        "folic_acid_tablets": r"(?:folic\s+acid\s+tablets?|folic\s+acid|ಫೋಲಿಕ್\s+ಆಸಿಡ್\s+ಮಾತ್ರೆ|फोलिक\s+एसिड\s+गोली)",
        "vaccination": r"(?:vaccin\w*|immuni[sz]\w*|ಲಸಿಕೆ|टीका|टीकाकरण)",
        "weight_measured": r"(?:weight\s+measured|weighed|ತೂಕ\s+ಅಳೆಯಲಾಗಿದೆ|वजन\s+मापा)",
        "blood_pressure_measured": r"(?:blood\s+pressure\s+measured|bp\s+measured|ರಕ್ತದೊತ್ತಡ\s+ಅಳೆಯಲಾಗಿದೆ|रक्तचाप\s+मापा)",
        "counselling": r"(?:counsell?ing\s+(?:provided|done|given)|सलाह\s+दी|ಸಮಾಲೋಚನೆ\s+ನೀಡಲಾಗಿದೆ)",
        "home_visit": r"(?:home\s+visit\s+(?:completed|done)|ಮನೆ\s+ಭೇಟಿ\s+ಮಾಡಲಾಗಿದೆ|घर\s+का\s+दौरा\s+किया)",
    }
    for service, phrase in variants.items():
        for match in re.finditer(phrase, text, re.I | re.UNICODE):
            left = text[max(0, match.start() - 28):match.start()]
            right = text[match.end():match.end() + 20]
            if re.search(r"(?:not|never|ಇಲ್ಲ|ಕೊಡಲಿಲ್ಲ|नहीं|नही)\s*$", left, re.I):
                if service == "vaccination":
                    observations["vaccination_status"] = "not_given"
                continue
            if re.match(r"\s*(?:(?:was|is|were)\s+)?not\s+(?:given|administered)|ಕೊಡಲಿಲ್ಲ|ನೀಡಿಲ್ಲ|नहीं\s+(?:दिया|दी|लगाया)", right, re.I):
                if service == "vaccination":
                    observations["vaccination_status"] = "not_given"
                continue
            planned = re.search(r"(?:will\s+(?:be\s+)?(?:given|administered|give|administer)|plan(?:ned)?\s+to|planned|ಯೋಜನೆ|ನೀಡಲು\s+ಯೋಜನೆ|देने\s+की\s+योजना)", left + " " + right, re.I)
            if planned:
                if service == "vaccination":
                    conflicts.append("services.vaccination")
                continue
            affirmative = re.search(r"(?:given|administered|completed|provided|done|ನೀಡಲಾಗಿದೆ|ಕೊಟ್ಟರು|ಆಯಿತು|दिया|दी\s+गई|लगाया\s+गया|कराया)", right, re.I)
            if affirmative or service in {"weight_measured", "blood_pressure_measured", "counselling", "home_visit"}:
                services.append(service)
    return list(dict.fromkeys(services)), observations, list(dict.fromkeys(conflicts))


def _followups(text: str, visit_date: date) -> tuple[list[FollowupDraft], list[tuple[str, str]]]:
    result: list[FollowupDraft] = []
    ambiguous: list[tuple[str, str]] = []
    relative_patterns = [
        (r"\btomorrow\b|\bnale\b|ನಾಳೆ|कल", 1),
        (rf"(?:in|after)\s+({_NORMALIZED_NUMBER})\s+days?|({_NORMALIZED_NUMBER})\s+दिन बाद|({_NORMALIZED_NUMBER})\s+ದಿನಗಳ? ನಂತರ", "days"),
        (rf"(?:in|after)\s+({_NORMALIZED_NUMBER})\s+weeks?|({_NORMALIZED_NUMBER})\s+हफ्ते|({_NORMALIZED_NUMBER})\s+ವಾರಗಳ? ನಂತರ", "weeks"),
        (rf"({_NORMALIZED_NUMBER})\s+(?:vara|vaara|wara)\s+(?:nantara|aadmele)", "weeks"),
    ]
    search_area = text
    for match in re.finditer(r"(?:follow[- ]?up|next\s+(?:visit|checkup)|ಮುಂದಿನ\s+ಭೇಟಿ|ಮುಂದಿನ\s+ಪರಿಶೀಲನೆ|अगली\s+(?:जांच|भेंट)|फॉलो.?अप).{0,90}", text, re.I | re.UNICODE):
        search_area = match.group(0)
        for pattern, unit in relative_patterns:
            found = re.search(pattern, search_area, re.I | re.UNICODE)
            if not found:
                continue
            if unit == 1:
                days = 1
            else:
                spoken = next((part for part in found.groups() if part), None)
                amount = _number(spoken) if spoken else None
                if not isinstance(amount, (int, float)) or not 1 <= amount <= 365:
                    ambiguous.append(("followups", "What is the date of the next checkup?"))
                    continue
                days = int(amount) * (7 if unit == "weeks" else 1)
            reason = "Next checkup" if re.search(r"checkup|ಪರಿಶೀಲನೆ|जांच", search_area, re.I) else "Follow-up"
            stated_reason = re.search(r"(?:follow.?up|next\s+(?:visit|checkup))\s+for\s+(.+?)(?=\s+(?:in|after|on)\s+\d|[,.]|$)", search_area, re.I)
            if stated_reason:
                reason = stated_reason.group(1).strip() or reason
            result.append(FollowupDraft(due_date=visit_date + timedelta(days=days), reason=reason))
            break

        # ISO date is unambiguous; Indian day-month-year notation is supported explicitly.
        iso = re.search(r"\b(20\d{2}-\d{2}-\d{2})\b", search_area)
        explicit = None
        if iso:
            try:
                explicit = date.fromisoformat(iso.group(1))
            except ValueError:
                ambiguous.append(("followups", "Please confirm the next visit date."))
        else:
            dmy = re.search(r"\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b", search_area)
            if dmy:
                day, month, year = map(int, dmy.groups())
                try:
                    explicit = date(year, month, day)
                except ValueError:
                    ambiguous.append(("followups", "Please confirm the next visit date."))
                if day <= 12 and month <= 12:
                    ambiguous.append(("followups", "Please confirm the next visit date (day/month/year)."))
                    explicit = None
        if explicit:
            result.append(FollowupDraft(due_date=explicit, reason="Follow-up"))

        month_day = re.search(
            r"(?:\bnext\s+month\b|\bagle\s+mahine\b|\bagale\s+mahine\b|अगले\s+महीने)"
            r"\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s+(?:tareekh|tarikh|तारीख|date|ko))?",
            search_area,
            re.I | re.UNICODE,
        )
        if month_day:
            day = int(month_day.group(1))
            year = visit_date.year + (1 if visit_date.month == 12 else 0)
            month = 1 if visit_date.month == 12 else visit_date.month + 1
            try:
                result.append(FollowupDraft(due_date=date(year, month, day), reason="Follow-up"))
            except ValueError:
                ambiguous.append(("followups", "Please confirm the next visit date."))
    deduped = {}
    for item in result:
        deduped[item.due_date] = item
    return list(deduped.values()), ambiguous


def _confirmation(language: str, name: str | None, category: str | None,
                  age: int | None, observations: dict[str, Any], services: list[str],
                  followups: list[FollowupDraft]) -> str:
    if language == "hi-IN":
        parts = [f"लाभार्थी: {name}" if name else "लाभार्थी का नाम अभी स्पष्ट नहीं है।"]
        if category == "pregnant":
            parts.append("गर्भावस्था की मुलाकात")
        if age is not None:
            parts.append(f"उम्र {age} वर्ष")
        if "systolic_bp" in observations:
            parts.append(f"रक्तचाप {observations['systolic_bp']}/{observations['diastolic_bp']}")
        if "weight_kg" in observations:
            parts.append(f"वजन {observations['weight_kg']} किलोग्राम")
        if "temperature_celsius" in observations:
            parts.append(f"तापमान {observations['temperature_celsius']} डिग्री सेल्सियस")
        if "pregnancy_month" in observations:
            parts.append(f"गर्भावस्था {observations['pregnancy_month']} महीने")
        if "pregnancy_weeks" in observations:
            parts.append(f"गर्भावस्था {observations['pregnancy_weeks']} सप्ताह")
        if services:
            parts.append("सेवाएँ: " + ", ".join(services))
        if followups:
            parts.append(f"अगली तारीख {followups[0].due_date.isoformat()}")
        return ". ".join(parts) + ". कृपया जाँचें और पुष्टि करें; अभी सहेजा नहीं गया है।"
    if language == "kn-IN":
        parts = [f"ಫಲಾನುಭವಿ: {name}" if name else "ಫಲಾನುಭವಿಯ ಹೆಸರು ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ."]
        if category == "pregnant":
            parts.append("ಗರ್ಭಾವಸ್ಥೆಯ ಭೇಟಿ")
        if age is not None:
            parts.append(f"ವಯಸ್ಸು {age} ವರ್ಷ")
        if "systolic_bp" in observations:
            parts.append(f"ರಕ್ತದೊತ್ತಡ {observations['systolic_bp']}/{observations['diastolic_bp']}")
        if "weight_kg" in observations:
            parts.append(f"ತೂಕ {observations['weight_kg']} ಕೆಜಿ")
        if "temperature_celsius" in observations:
            parts.append(f"ತಾಪಮಾನ {observations['temperature_celsius']} ಡಿಗ್ರಿ ಸೆಲ್ಸಿಯಸ್")
        if "pregnancy_month" in observations:
            parts.append(f"ಗರ್ಭಾವಸ್ಥೆ {observations['pregnancy_month']} ತಿಂಗಳು")
        if "pregnancy_weeks" in observations:
            parts.append(f"ಗರ್ಭಾವಸ್ಥೆ {observations['pregnancy_weeks']} ವಾರ")
        if services:
            parts.append("ಸೇವೆಗಳು: " + ", ".join(services))
        if followups:
            parts.append(f"ಮುಂದಿನ ದಿನಾಂಕ {followups[0].due_date.isoformat()}")
        return ". ".join(parts) + ". ಪರಿಶೀಲಿಸಿ ದೃಢೀಕರಿಸಿ; ಇನ್ನೂ ಉಳಿಸಲಾಗಿಲ್ಲ."
    parts = [f"Beneficiary: {name}" if name else "Beneficiary name is not clear."]
    if category:
        parts.append(f"Category: {category}")
    if age is not None:
        parts.append(f"Age: {age}")
    if "systolic_bp" in observations:
        parts.append(f"Blood pressure: {observations['systolic_bp']}/{observations['diastolic_bp']}")
    if "weight_kg" in observations:
        parts.append(f"Weight: {observations['weight_kg']} kg")
    if "temperature_celsius" in observations:
        parts.append(f"Temperature: {observations['temperature_celsius']} °C")
    if "pregnancy_month" in observations:
        parts.append(f"Pregnancy duration: {observations['pregnancy_month']} months")
    if "pregnancy_weeks" in observations:
        parts.append(f"Pregnancy duration: {observations['pregnancy_weeks']} weeks")
    if services:
        parts.append("Services: " + ", ".join(services))
    if followups:
        parts.append(f"Next follow-up: {followups[0].due_date.isoformat()}")
    return ". ".join(parts) + ". Please review and confirm; this has not been saved."


def _field_statuses(draft: StructuredVisitDraft, uncertain_fields: set[str]) -> dict[str, ExtractionFieldStatus]:
    """Describe transcript support, not worker or clinical verification."""

    def status(path: str, present: bool, blocker: str | None = None) -> ExtractionFieldStatus:
        if path in uncertain_fields or (blocker is not None and blocker in uncertain_fields):
            return ExtractionFieldStatus.uncertain
        return ExtractionFieldStatus.stated if present else ExtractionFieldStatus.missing

    values = draft.observations
    result = {
        "beneficiary_name": status("beneficiary_name", bool(draft.beneficiary_name)),
        "beneficiary_id": status("beneficiary_id", draft.beneficiary_id is not None),
        "age": status("age", draft.age is not None),
        "category": status("category", draft.category is not None),
        "village": status("village", draft.village is not None),
        "observations.systolic_bp": status("observations.systolic_bp", "systolic_bp" in values, "observations.blood_pressure"),
        "observations.diastolic_bp": status("observations.diastolic_bp", "diastolic_bp" in values, "observations.blood_pressure"),
        "observations.weight_kg": status("observations.weight_kg", "weight_kg" in values),
        "observations.temperature_celsius": status("observations.temperature_celsius", "temperature_celsius" in values),
        "observations.pregnancy_month": status("observations.pregnancy_month", "pregnancy_month" in values),
        "observations.pregnancy_weeks": status("observations.pregnancy_weeks", "pregnancy_weeks" in values),
        "observations.vaccination_status": status("observations.vaccination_status", "vaccination_status" in values),
        "services": status("services", bool(draft.services)),
        "followups": status("followups", bool(draft.followups), "followups"),
    }
    for service in ("iron_tablets", "folic_acid_tablets", "vaccination", "weight_measured",
                    "blood_pressure_measured", "counselling", "home_visit"):
        present = service in draft.services
        result[f"services.{service}"] = status(f"services.{service}", present)
    return result


def _extract_deterministic(request: VisitExtractionRequest, today: date | None = None) -> ExtractionResponse:
    source = normalize_transcript(request.transcript)
    text = replace_number_words(source).casefold()
    visit_date = request.visit_date or today or datetime.now(_INDIA).date()
    beneficiary_name = _name(source)
    beneficiary_id = _extract_beneficiary_id(text)
    age, invalid_age = _extract_age(text)
    category = _extract_category(text)
    observations, invalid_pregnancy = _extract_pregnancy(text)
    conflicts: list[str] = []
    ambiguous: list[tuple[str, str]] = []
    if invalid_age:
        ambiguous.append(("age", "Please confirm the beneficiary's age."))
    for field in invalid_pregnancy:
        question = "Please confirm the pregnancy duration in months." if field.endswith("month") else "Please confirm the pregnancy duration in weeks."
        ambiguous.append((field, question))

    bp, bp_conflict = _extract_bp(text)
    conflicts.extend(bp_conflict)
    if bp:
        observations.update(bp)

    weight, weight_ambiguous = _extract_measurement(
        text, r"\bweight\b|ತೂಕ|वजन", "kg", "weight_kg", 0.5, 300,
    )
    if weight is not None:
        observations["weight_kg"] = weight
    if weight_ambiguous:
        ambiguous.append(("observations.weight_kg", "Please confirm the weight and its unit (kg)."))

    temperature, temp_ambiguous = _extract_measurement(
        text, r"\btemperature\b|ತಾಪಮಾನ|ಉಷ್ಣತೆ|तापमान|बुखार", "c", "temperature_celsius", 25, 45,
    )
    if temperature is not None:
        observations["temperature_celsius"] = temperature
    if temp_ambiguous:
        ambiguous.append(("observations.temperature_celsius", "Please confirm the temperature in Celsius."))

    services, service_observations, service_conflicts = _extract_services(text)
    observations.update(service_observations)
    conflicts.extend(service_conflicts)
    followups, followup_ambiguities = _followups(text, visit_date)
    ambiguous.extend(followup_ambiguities)
    missing, questions = clarifications(
        beneficiary_name=beneficiary_name,
        conflicts=list(dict.fromkeys(conflicts)),
        ambiguous=ambiguous,
        language=request.language.value,
    )

    draft = StructuredVisitDraft(
        beneficiary_id=beneficiary_id,
        beneficiary_name=beneficiary_name,
        age=age,
        category=category,
        village=_extract_village(source),
        visit_date=visit_date,
        language=request.language,
        transcript=request.transcript,
        observations=observations,
        services=services,
        notes=None,
        followups=followups,
        unresolved_fields=missing,
    )
    confirmation = _confirmation(request.language.value, beneficiary_name, category,
                                  age, observations, services, followups)
    if questions:
        confirmation += " " + " ".join(questions)
    return ExtractionResponse(
        extracted_data=draft,
        field_status=_field_statuses(
            draft,
            set(conflicts) | {field for field, _ in ambiguous},
        ),
        missing_fields=missing,
        clarification_questions=questions,
        needs_clarification=bool(questions),
        confirmation_text=confirmation,
        mode="demo",
    )


def _path_resolved(path: str, draft: StructuredVisitDraft) -> bool:
    observations = draft.observations
    if path == "beneficiary_name":
        return bool(draft.beneficiary_name)
    if path == "age":
        return draft.age is not None
    if path == "observations.blood_pressure":
        return observations.get("systolic_bp") is not None and observations.get("diastolic_bp") is not None
    if path.startswith("observations."):
        return observations.get(path.split(".", 1)[1]) is not None
    if path == "services.vaccination":
        return "vaccination" in draft.services or observations.get("vaccination_status") in {"given", "not_given"}
    if path == "followups":
        return bool(draft.followups)
    return False


def _path_uncertain(path: str, statuses: dict[str, ExtractionFieldStatus]) -> bool:
    if path == "observations.blood_pressure":
        return any(statuses.get(key) == ExtractionFieldStatus.uncertain for key in (
            "observations.systolic_bp", "observations.diastolic_bp",
        ))
    if path == "services.vaccination":
        return any(statuses.get(key) == ExtractionFieldStatus.uncertain for key in (
            "services.vaccination", "observations.vaccination_status",
        ))
    return statuses.get(path) == ExtractionFieldStatus.uncertain


def _candidate_response(base: ExtractionResponse, candidate: groq_extraction_service.GroqVisitCandidate,
                        request: VisitExtractionRequest) -> ExtractionResponse:
    """Merge only literal, field-specific evidence; deterministic extraction stays the fallback."""
    deterministic_dates = {followup.due_date for followup in base.extracted_data.followups}
    evidence_failure = groq_extraction_service.candidate_evidence_failure(
        candidate, request.transcript, deterministic_dates,
    )
    if evidence_failure:
        _LOGGER.warning("Groq extraction fallback reason=unsupported_evidence category=%s", evidence_failure)
        return base
    supported_service = any(
        (quote := candidate.evidence.get(f"services.{service}") or candidate.evidence.get(service))
        and groq_extraction_service._supports_service(service, quote, request.transcript)
        for service in candidate.services
    )
    scalar_claims = (
        candidate.beneficiary_name, candidate.age, candidate.category, candidate.village,
        candidate.systolic_bp, candidate.diastolic_bp, candidate.weight_kg,
        candidate.temperature_celsius, candidate.pregnancy_month, candidate.pregnancy_weeks,
        candidate.vaccination_status,
    )
    if not any(value is not None for value in scalar_claims) and not supported_service and not candidate.followups and not candidate.conflicts:
        _LOGGER.warning("Groq extraction fallback reason=no_verified_fields")
        return base
    draft = base.extracted_data.model_copy(deep=True)
    values = {
        "beneficiary_name": candidate.beneficiary_name,
        "age": candidate.age,
        "category": candidate.category,
        "village": candidate.village,
        "systolic_bp": candidate.systolic_bp,
        "diastolic_bp": candidate.diastolic_bp,
        "weight_kg": candidate.weight_kg,
        "temperature_celsius": candidate.temperature_celsius,
        "pregnancy_month": candidate.pregnancy_month,
        "pregnancy_weeks": candidate.pregnancy_weeks,
        "vaccination_status": candidate.vaccination_status,
    }
    paths = {
        "beneficiary_name": "beneficiary_name", "age": "age", "category": "category", "village": "village",
        "systolic_bp": "observations.systolic_bp", "diastolic_bp": "observations.diastolic_bp",
        "weight_kg": "observations.weight_kg", "temperature_celsius": "observations.temperature_celsius",
        "pregnancy_month": "observations.pregnancy_month", "pregnancy_weeks": "observations.pregnancy_weeks",
        "vaccination_status": "observations.vaccination_status",
    }
    conflicts = []
    conflict_path_for = {
        "beneficiary_name": "beneficiary_name", "age": "age", "category": "category", "village": "village",
        "systolic_bp": "observations.blood_pressure", "diastolic_bp": "observations.blood_pressure",
        "weight_kg": "observations.weight_kg", "temperature_celsius": "observations.temperature_celsius",
        "pregnancy_month": "observations.pregnancy_month", "pregnancy_weeks": "observations.pregnancy_weeks",
        "vaccination_status": "services.vaccination",
    }
    for key, value in values.items():
        if value is None:
            continue
        path = paths[key]
        if _path_uncertain(path, base.field_status):
            continue
        quote = candidate.evidence.get(path) or candidate.evidence.get(key)
        if quote and groq_extraction_service._supports(key, value, quote, request.transcript):
            if key in {"beneficiary_name", "age", "category", "village"}:
                current = getattr(draft, key)
                if current is None:
                    setattr(draft, key, value)
                elif current != value:
                    conflicts.append(conflict_path_for[key])
            else:
                current = draft.observations.get(key)
                if current is None:
                    draft.observations[key] = value
                elif current != value:
                    conflicts.append(conflict_path_for[key])

    for service in candidate.services:
        path = f"services.{service}"
        if base.field_status.get(path) == ExtractionFieldStatus.uncertain:
            continue
        quote = candidate.evidence.get(path) or candidate.evidence.get(service)
        if not quote or not groq_extraction_service._supports_service(service, quote, request.transcript):
            _LOGGER.warning("Groq extraction field ignored reason=unsupported_service_evidence")
            continue
        if service == "vaccination" and draft.observations.get("vaccination_status") == "not_given":
            conflicts.append("services.vaccination")
        elif service not in draft.services:
            draft.services.append(service)

    for followup in candidate.followups:
        if _path_uncertain("followups", base.field_status):
            continue
        if not any(item.due_date == followup.due_date for item in draft.followups):
            draft.followups.append(FollowupDraft(due_date=followup.due_date, reason="Follow-up"))

    for conflict in candidate.conflicts:
        if groq_extraction_service._supports_conflict(conflict, request.transcript):
            conflicts.append(conflict.field)
    conflicts = list(dict.fromkeys(conflicts))

    # A supported conflict invalidates that value and becomes a server-side blocker.
    for path in conflicts:
        if path == "beneficiary_name":
            draft.beneficiary_name = None
        elif path == "age":
            draft.age = None
        elif path == "category":
            draft.category = None
        elif path == "village":
            draft.village = None
        elif path == "observations.blood_pressure":
            draft.observations.pop("systolic_bp", None)
            draft.observations.pop("diastolic_bp", None)
        elif path.startswith("observations."):
            draft.observations.pop(path.split(".", 1)[1], None)
        elif path == "services.vaccination":
            draft.observations.pop("vaccination_status", None)
            draft.services = [service for service in draft.services if service != "vaccination"]

    missing = [path for path in base.missing_fields
               if _path_uncertain(path, base.field_status) or not _path_resolved(path, draft)]
    missing.extend(path for path in conflicts if path not in missing)
    questions_by_field = dict(zip(base.missing_fields, base.clarification_questions))
    questions = [questions_by_field[path] for path in base.missing_fields if path in missing and path in questions_by_field]
    new_conflicts = [path for path in conflicts if path not in base.missing_fields]
    if new_conflicts:
        _, conflict_questions = clarifications(
            beneficiary_name=None if "beneficiary_name" in new_conflicts else draft.beneficiary_name,
            conflicts=new_conflicts, ambiguous=[], language=request.language.value,
        )
        questions.extend(conflict_questions)

    draft.unresolved_fields = list(dict.fromkeys(missing))
    uncertain = {key for key, value in base.field_status.items() if value == ExtractionFieldStatus.uncertain}
    uncertain.update(conflicts)
    try:
        # Revalidate the merged data through the public Pydantic model before returning it.
        draft = StructuredVisitDraft.model_validate(draft.model_dump(mode="python"))
    except ValidationError:
        _LOGGER.warning("Groq extraction fallback reason=merged_output_validation_failed")
        return base
    confirmation = _confirmation(request.language.value, draft.beneficiary_name,
                                 draft.category.value if draft.category else None, draft.age,
                                 draft.observations, draft.services, draft.followups)
    if questions:
        confirmation += " " + " ".join(questions)
    return ExtractionResponse(
        extracted_data=draft,
        field_status=_field_statuses(draft, uncertain),
        missing_fields=draft.unresolved_fields,
        clarification_questions=questions,
        needs_clarification=bool(questions),
        confirmation_text=confirmation,
        mode="ai",
    )


def extract_visit(request: VisitExtractionRequest, today: date | None = None) -> ExtractionResponse:
    """Use Groq when enabled and usable; otherwise preserve keyless deterministic behavior."""
    base = _extract_deterministic(request, today=today)
    try:
        candidate = groq_extraction_service.get_candidate(
            request.transcript, request.language, base.extracted_data.visit_date,
        )
        if candidate is not None:
            return _candidate_response(base, candidate, request)
    except Exception:
        # Provider failures never prevent the deterministic visit flow.
        _LOGGER.warning("Groq extraction fallback reason=pipeline_error")
        pass
    return base
