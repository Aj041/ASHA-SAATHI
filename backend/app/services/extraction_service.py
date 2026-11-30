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
_NORMALIZED_NUMBER = r"\d+(?:[ -]\d+)?"
_LOGGER = logging.getLogger(__name__)

_MONTH_NAMES = {
    "january": 1, "jan": 1, "जनवरी": 1, "ಜನವರಿ": 1,
    "february": 2, "feb": 2, "फ़रवरी": 2, "फरवरी": 2, "ಫೆಬ್ರವರಿ": 2,
    "march": 3, "mar": 3, "मार्च": 3, "ಮಾರ್ಚ್": 3,
    "april": 4, "apr": 4, "अप्रैल": 4, "ಏಪ್ರಿಲ್": 4,
    "may": 5, "मई": 5, "ಮೇ": 5,
    "june": 6, "jun": 6, "जून": 6, "ಜೂನ್": 6,
    "july": 7, "jul": 7, "जुलाई": 7, "ಜುಲೈ": 7,
    "august": 8, "aug": 8, "अगस्त": 8, "ಆಗಸ್ಟ್": 8,
    "september": 9, "sep": 9, "sept": 9, "सितंबर": 9, "ಸೆಪ್ಟೆಂಬರ್": 9,
    "october": 10, "oct": 10, "अक्टूबर": 10, "ಅಕ್ಟೋಬರ್": 10,
    "november": 11, "nov": 11, "नवंबर": 11, "ನವೆಂಬರ್": 11,
    "december": 12, "dec": 12, "दिसंबर": 12, "दिसम्बर": 12, "ಡಿಸೆಂಬರ್": 12,
}
_MONTHS_PATTERN = "|".join(re.escape(k) for k in _MONTH_NAMES)


def _number(raw: str) -> int | float | None:
    return number_value(raw)


def _unicode_name(raw: str) -> str | None:
    """Extract a leading comma-delimited name while preserving Unicode marks."""
    text = unicodedata.normalize("NFC", normalize_transcript(raw))
    head = re.split(r"[,।;]", text, maxsplit=1)[0].strip(" .;:")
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
        "weight", "temperature", "vaccin", "immuni", "counsell", "home visit",
        "iron tablet", "folic acid", "ifa", "follow-up", "follow up", "next visit",
        "next checkup", "age ", "village ", "beneficiary id", "blood pressure", "bp",
        "रक्तचाप", "रक्तदाब", "ರಕ್ತದ ಒತ್ತಡ", "ನವಜಾತ", "ಮಗು",
        "i ", "she ", "he ", "they ",
        "ಗರ್ಭಿಣಿ", "ಬच्चा", "बच्चा", "नवजात", "गर्भवती", "महिला",
        "लाभार्थी", "नाम", "ಹೆಸರು", "ಫಲಾನುಭವಿ",
    )
    if valid_tokens and not candidate.casefold().startswith(generic_prefixes):
        return candidate
    return None


def _name(raw: str) -> str | None:
    unicode_candidate = _unicode_name(raw)
    if unicode_candidate:
        return unicode_candidate
    text = normalize_transcript(raw)
    token = r"[A-Za-z\u0900-\u097F\u0C80-\u0CFF\w'-]+"
    patterns = [
        rf"^\s*(?:baby\s+)?({token}(?:\s+{token}){{0,2}})\s*,",
        rf"\b(?:name is|beneficiary is)\s+({token}(?:\s+{token}){{0,2}})",
        r"(?i:\b(?:visited|visiting|met)\s+)([A-Z][a-z'-]+(?:\s+[A-Z][a-z'-]+){0,2})\b",
        rf"^\s*({token}(?:\s+{token}){{0,2}})\s+(?:की|का|के|avara|avara manege|ke ghar|ka|ki|ke)(?:\s+|$)",
    ]
    for pattern in patterns:
        match = (
            re.search(pattern, raw, flags=re.UNICODE)
            if "([A-Z]" in pattern
            else re.search(pattern, text, flags=re.IGNORECASE | re.UNICODE)
        )
        if match:
            candidate = match.group(1).strip(" ,.;:")
            if _unicode_name(candidate) is not None:
                # Retain the user's spelling/case from the source transcript.
                source_match = re.search(re.escape(candidate), raw, flags=re.IGNORECASE)
                if source_match:
                    candidate = source_match.group(0)
                return candidate
    # A name immediately before a supported descriptor can be spoken without a comma.
    markers = r"\s+(?=(?:age\b|is pregnant\b|pregnant\b|newborn\b|ತಿಂಗಳು|गर्भवती|ವಯಸ್ಸು))"
    match = re.match(rf"\s*({token}(?:\s+{token}){{0,2}})" + markers, text, re.I)
    if match:
        candidate = match.group(1).strip()
        if _unicode_name(candidate) is not None and candidate.casefold() not in {"blood", "is", "she is"}:
            return candidate
    return None


def _extract_age(text: str) -> tuple[int | None, bool]:
    patterns = [
        r"(?:\bage\b|उम्र|आयु|ವಯಸ್ಸು|ವರ್ಷದ)\s*(?:is\s*|:\s*)?(-?\d+(?:\.\d+)?)",
        r"(?<![\d.-])(-?\d+(?:\.\d+)?)\s*[- ]years?[- ]old\b",
        r"(?<![\d.-])(-?\d+(?:\.\d+)?)\s*(?:ವರ್ಷದ|वर्ष की उम्र)",
    ]
    values = set()
    for pattern in patterns:
        for match in re.finditer(pattern, text, re.I):
            value = float(match.group(1))
            if not value.is_integer() or not 0 <= value <= 120:
                return None, True
            values.add(int(value))
    if len(values) > 1:
        return None, True
    if values:
        return values.pop(), False
    return None, bool(re.search(r"\bage\s+(?:is\s+)?\w|(?:उम्र|आयु|ವಯಸ್ಸು)\s*\w", text, re.I))


_MEASUREMENTS = {
    "weight_kg": (
        r"\b(?:weight|tooka)\b|ತೂಕ|व(?:ज\u093c?|ज़)न",
        r"kilograms?|kgs?|kilos?|ಕಿಲೋಗ್ರಾಂ|ಕೆ\s*ಜಿ|किलोग्राम्स?|किग्रा\.?|किलो", 0.5, 300,
    ),
    "temperature_celsius": (
        r"\btemperature\b|ತಾಪಮಾನ|ಉಷ್ಣತೆ|तापमान|बुखार",
        r"degrees?\s+celsius|celsius|°?c|ಸೆಲ್ಸಿಯಸ್|ಡಿಗ್ರಿ\s+c|डिग्री\s+सेल्सियस|सेल्सियस", 25, 45,
    ),
}


def _extract_category(text: str) -> str | None:
    if re.search(r"\bpregnant\b|गर्भवती|ಗರ್ಭಿಣಿ", text, re.I):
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
        start = text.rfind(",", 0, match.start()) + 1
        end = text.find(",", match.end())
        nearby = text[start:] if end == -1 else text[start:end]
        if re.match(r"\s+(?:old|ago|after|since)\b", text[match.end():], re.I):
            return False
        prefix = text[max(0, match.start() - 40):match.start()]
        is_pregnancy = re.search(pregnancy_words, nearby, re.I) is not None
        is_followup_interval = re.search(rf"(?:{followup_words})(?:\s+\w+){{0,3}}\s*$", prefix, re.I) is not None
        return is_pregnancy and not is_followup_interval

    for key, units, maximum in (
        ("pregnancy_month", r"months?|महिने|महीने|माह|ತಿಂಗಳು|ತಿಂಗಳ", 10),
        ("pregnancy_weeks", r"weeks?|ವಾರಗಳು|ವಾರ|हफ्ते|सप्ताह", 45),
    ):
        values = {
            float(match.group(1))
            for match in re.finditer(rf"(?<![\d.])(-?\d+(?:\.\d+)?)\s*(?:{units})(?!\w)", text, re.I)
            if is_gestation_phrase(match)
        }
        if len(values) == 1 and all(value.is_integer() and 1 <= value <= maximum for value in values):
            result[key] = int(values.pop())
        elif values:
            invalid.append(f"observations.{key}")
    return result, invalid


def _extract_bp(text: str) -> tuple[dict[str, int] | None, list[str]]:
    label = r"\bblood\s*pressure\b|\b(?:bp|bee\s+pee)\b|रक्तचाप|बी\s*पी|ರಕ್ತದ\s*ಒತ್ತಡ|ಬಿಪಿ"
    separator = r"/|\bover\b|\bby\b|\bपर\b|बटा|बाय|ಮೇಲೆ|ಮತ್ತು"
    number = r"-?\d+(?:\.\d+)?(?!\d|\.\d)"
    pattern = rf"(?:{label})\s*(?:is\s*|:\s*|ಅಂದರೆ\s*|है\s*)?({number})(?:\s*(?:{separator})\s*({number}))?"
    repeat = re.compile(rf"\s*(?:,|\band\b|\bor\b|\bthen\b)\s*({number})\s*(?:{separator})\s*({number})")
    readings = set()
    for match in re.finditer(pattern, text, re.I):
        if match.group(2) is None:
            return None, ["observations.blood_pressure"]
        pairs = [match.groups()]
        end = match.end()
        while second := repeat.match(text, end):
            pairs.append(second.groups())
            end = second.end()
        if re.match(r"\s*(?:/|[-–]|or\b|to\b)\s*\d", text[end:]):
            return None, ["observations.blood_pressure"]
        for pair in pairs:
            systolic, diastolic = map(float, pair)
            if not (systolic.is_integer() and diastolic.is_integer()
                    and 50 <= systolic <= 300 and 30 <= diastolic <= 200 and systolic > diastolic):
                return None, ["observations.blood_pressure"]
            readings.add((int(systolic), int(diastolic)))
    if len(readings) > 1:
        return None, ["observations.blood_pressure"]
    if readings:
        systolic, diastolic = readings.pop()
        return {"systolic_bp": systolic, "diastolic_bp": diastolic}, []
    return None, []


def _extract_measurement(text: str, key: str) -> tuple[float | None, bool]:
    labels, units, minimum, maximum = _MEASUREMENTS[key]
    number = r"-?\d+(?:\.\d+)?"
    reading = rf"({number})\s*((?:{units})(?!\w))"
    if key == "weight_kg":
        # "Wait" is also a verb. Require a clause-initial label and an
        # explicit kilogram reading before treating it as an ASR error.
        labels += rf"|(?:^|(?<=,))\s*wait\b(?=\s*(?:is\s*|:\s*)?{number}\s*(?:{units})(?!\w))"
    pattern = rf"(?:(?:{labels})\s*(?:is\s*|:\s*)?({number})\s*((?:{units})(?!\w))?|({number})\s*((?:{units})(?!\w))\s*(?:{labels}))"
    repeat = re.compile(rf"\s*(?:,|\band\b|\bor\b|\bthen\b)\s*{reading}", re.I)
    values = set()
    for match in re.finditer(pattern, text, re.I):
        val_str = match.group(1) or match.group(3)
        unit_str = match.group(2) or match.group(4)
        value = float(val_str)
        if unit_str is None or not minimum <= value <= maximum:
            return None, True
        if re.match(r"\s*(?:[-–]|\bto\b|\bor\b)\s*\d", text[match.end():], re.I):
            return None, True
        values.add(value)
        end = match.end()
        while second := repeat.match(text, end):
            values.add(float(second.group(1)))
            end = second.end()
    if len(values) > 1:
        return None, True
    return (values.pop(), False) if values else (None, False)


# Keep decimal points within a clause and preserve original text for evidence.
_CLAUSE_BREAK = re.compile(r"[,;!?\n।]|(?<!\d)\.|\.(?!\d)|\b(?:but|however)\b", re.I)
_SERVICE_LABELS = {
    "iron_tablets": r"\biron\s+tablets?\b|ಐರನ್\s+ಮಾತ್ರೆ|ಕಬ್ಬಿಣದ\s+ಮಾತ್ರೆ|आयरन\s+की\s+(?:गोली|गोलि(?:यां|याँ|या)?)|लौह\s+(?:गोली|गोलि(?:यां|याँ|या)?)",
    "folic_acid_tablets": r"\b(?:folic\s+acid(?:\s+tablets?)?|ifa(?:\s+tablets?)?)\b|ಫೋಲಿಕ್\s+ಆಸಿಡ್\s+ಮಾತ್ರೆ|फोलिक\s+एसिड\s+(?:गोली|गोलि(?:यां|याँ|या)?)|आईएफए(?:\s+की\s+(?:गोली|गोलि(?:यां|याँ|या)?))?|आई\s*एफ\s*ए",
    "vaccination": r"\b(?:vaccin\w*|immuni[sz]\w*)\b|ಲಸಿಕೆ|टीकाकरण|टीका",
    "weight_measured": r"\b(?:weight|weighed)\b|ತೂಕ|वजन",
    "blood_pressure_measured": r"\b(?:blood\s+pressure|bp)\b|ರಕ್ತದ\s*ಒತ್ತಡ|ಬಿಪಿ|रक्तचाप|बीपी",
    "counselling": r"\bcounsell?ing\b|सलाह|ಸಮಾಲೋಚನೆ",
    "home_visit": r"\bhome\s+visit\b|ಮನೆ\s+ಭೇಟಿ|घर\s+का\s+दौरा",
}
_ROMAN_HINDI_NEGATION = r"\bnahin?\b"
_NEGATION = re.compile(
    rf"\b(?:not|never|no|without|unable|declined|refused|missed|skipped)\b|\b\w+n['’]t\b|"
    rf"{_ROMAN_HINDI_NEGATION}|नहीं|नही|ಇಲ್ಲ|ಕೊಡಲಿಲ್ಲ|ನೀಡಿಲ್ಲ|ಮಾಡಲಿಲ್ಲ",
    re.I,
)
_PLANNING = re.compile(
    r"\b(?:will|would|should|may|might|could|plan(?:s|ned|ning)?|scheduled|due|tomorrow|"
    r"next\s+(?:visit|week|month)|to\s+be|if|pending|recommended|needs?\s+to)\b|"
    r"ಯೋಜನೆ|ನೀಡಲಾಗುವುದು|देने\s+की\s+योजना|दिया\s+जाएगा|कल", re.I,
)
_COMPLETION = {
    "weight_measured": r"measured|ಅಳೆಯಲಾಗಿದೆ|मापा",
    "blood_pressure_measured": r"measured|ಅಳೆಯಲಾಗಿದೆ|मापा",
    "home_visit": r"completed|done|conducted|ಮಾಡಲಾಗಿದೆ|ಮಾಡಿದರು|किया",
    "counselling": r"provided|done|given|completed|ನೀಡಲಾಗಿದೆ|दी",
}
_DEFAULT_COMPLETION = r"given|administered|provided|completed|done|ನೀಡಲಾಗಿದೆ|ಕೊಟ್ಟರು|ಆಯಿತು|दिया|दी|दीं|दिए|लगाया|लगाई|कराया|कराई"


def _clauses(transcript: str):
    # Questions cannot establish that a visit fact occurred.
    start = 0
    for delimiter in _CLAUSE_BREAK.finditer(transcript):
        if delimiter.group() != "?":
            yield transcript[start:delimiter.start()].strip()
        start = delimiter.end()
    yield transcript[start:].strip()


def _service_mentions(transcript: str) -> dict[str, dict[str, str]]:
    mentions: dict[str, dict[str, str]] = {}
    for quote in _clauses(transcript):
        clause = normalize_transcript(quote).casefold()
        matches = sorted(
            (match.start(), match.end(), service)
            for service, label in _SERVICE_LABELS.items()
            for match in re.finditer(label, clause)
        )
        for index, (start, end, service) in enumerate(matches):
            previous = matches[index - 1][1] if index else 0
            following = matches[index + 1][0] if index + 1 < len(matches) else len(clause)
            left, right = clause[previous:start], clause[end:following]
            completion = _COMPLETION.get(service, _DEFAULT_COMPLETION)
            positive = (
                clause[start:end] == "weighed"
                or re.match(rf"\s*(?:(?:was|were|has\s+been|have\s+been)\s+)?(?:{completion})(?![a-z])", right)
                or re.search(rf"(?<![a-z])(?:{completion})\s+(?:the\s+)?$", left)
            )
            if _PLANNING.search(clause):
                status = "planned"
            elif _NEGATION.search(clause):
                explicit_denial = (
                    re.search(r"\b(?:no|without|declined|refused|missed|skipped)\s+(?:the\s+)?$", left)
                    or re.match(
                        rf"\s*(?:(?:was|were|is|has\s+been)\s+)?(?:not|never)\s+(?:{completion})(?![a-z])",
                        right,
                    )
                    or re.match(r"\s*(?:ಕೊಡಲಿಲ್ಲ|ನೀಡಿಲ್ಲ|ಮಾಡಲಿಲ್ಲ|नहीं\s*(?:दिया|दी|दीं|दिए|लगाया|लगाई|कराया|कराई))", right)
                    or re.fullmatch(
                        rf"\s*(?:(?:was|were)\s+)?(?:"
                        rf"(?:{completion})\s+{_ROMAN_HINDI_NEGATION}(?:\s+(?:tha|thi|the|hua|hui|huye))?"
                        rf"|{_ROMAN_HINDI_NEGATION}\s+(?:{completion}|diya|di|lagaya|hua|hui)"
                        rf"(?:\s+(?:gaya|gayi|tha|thi|the))?)\s*",
                        right,
                    )
                )
                status = "negated" if explicit_denial else "uncertain"
            elif positive:
                status = "completed"
            else:
                continue
            mentions.setdefault(service, {}).setdefault(status, quote)
    return mentions


def _extract_services(mentions: dict[str, dict[str, str]]) -> tuple[list[str], dict[str, str], list[str]]:
    services = []
    observations = {}
    conflicts = []
    for service in _SERVICE_LABELS:
        statuses = mentions.get(service, {})
        if statuses.keys() == {"completed"}:
            services.append(service)
        elif service == "vaccination" and statuses:
            if statuses.keys() == {"negated"}:
                observations["vaccination_status"] = "not_given"
            else:
                conflicts.append("services.vaccination")
    return services, observations, conflicts


def _followups(text: str, visit_date: date) -> tuple[list[FollowupDraft], list[tuple[str, str]]]:
    result: list[FollowupDraft] = []
    ambiguous: list[tuple[str, str]] = []
    mixed_relative_patterns = [
        # "Kal" can also mean yesterday. Require it to be the entire
        # scheduling phrase in a clause that starts with a follow-up cue.
        (r"^\s+kal\s*$", 1),
        (r"^\s+(\d+)\s+days?\s+(?:बाद|baad)\s*$", "days"),
        (r"^\s+(\d+)\s+weeks?\s+(?:बाद|baad)\s*$", "weeks"),
    ]
    relative_patterns = [
        (r"\btomorrow\b|\bnale\b|ನಾಳೆ|कल", 1),
        (rf"(?:in|after)\s+({_NORMALIZED_NUMBER})\s+days?|({_NORMALIZED_NUMBER})\s+दिन बाद|({_NORMALIZED_NUMBER})\s+ದಿನಗಳ? ನಂತರ", "days"),
        (rf"(?:in|after)\s+({_NORMALIZED_NUMBER})\s+weeks?|({_NORMALIZED_NUMBER})\s+हफ्ते|({_NORMALIZED_NUMBER})\s+ವಾರಗಳ? ನಂತರ", "weeks"),
        (rf"({_NORMALIZED_NUMBER})\s+(?:vara|vaara|wara)\s+(?:nantara|aadmele)", "weeks"),
    ]
    cue = r"follow[- ]?up|next\s+(?:visit|checkup)|ಮುಂದಿನ\s+ಭೇಟಿ|ಮುಂದಿನ\s+ಪರಿಶೀಲನೆ|अगली\s+(?:जांच|भेंट)|फॉलो.?अप"
    for match in re.finditer(rf"(?:{cue})([^,;]{{0,90}})", text, re.I):
        search_area = match.group(0)
        clause_start = max(text.rfind(",", 0, match.start()), text.rfind(";", 0, match.start())) + 1
        prefix = text[clause_start:match.start()].strip()
        patterns = relative_patterns if prefix else mixed_relative_patterns + relative_patterns
        for pattern, unit in patterns:
            found = re.search(pattern, match.group(1), re.I)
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
            else:
                named_date = re.search(
                    rf"(?:\b(\d{{1,2}})(?:st|nd|rd|th)?\s+({_MONTHS_PATTERN})|({_MONTHS_PATTERN})\s+(\d{{1,2}})(?:st|nd|rd|th)?)"
                    rf"(?:\s+(?:ko|को|annu|ಅಂದು|tareekh|तारीख))?(?:\s+(20\d{{2}}))?",
                    search_area,
                    re.I | re.UNICODE,
                )
                if named_date:
                    g = named_date.groups()
                    day_str = g[0] or g[3]
                    month_str = g[1] or g[2]
                    year_str = g[4]
                    month = _MONTH_NAMES.get(month_str.lower()) if month_str else None
                    if month and day_str:
                        day = int(day_str)
                        year = int(year_str) if year_str else (visit_date.year + (1 if month < visit_date.month else 0))
                        try:
                            explicit = date(year, month, day)
                        except ValueError:
                            ambiguous.append(("followups", "Please confirm the next visit date."))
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
        "observations.vaccination_status": status("observations.vaccination_status", "vaccination_status" in values, "services.vaccination"),
        "services": status("services", bool(draft.services)),
        "followups": status("followups", bool(draft.followups), "followups"),
    }
    for service in ("iron_tablets", "folic_acid_tablets", "vaccination", "weight_measured",
                    "blood_pressure_measured", "counselling", "home_visit"):
        present = service in draft.services
        result[f"services.{service}"] = status(f"services.{service}", present)
    return result


def _normalized_numbers(text: str) -> str:
    return replace_number_words(normalize_transcript(text)).casefold()


def _asserted_clauses(transcript: str):
    for quote in _clauses(transcript):
        if not (_NEGATION.search(quote) or _PLANNING.search(quote)
                or re.search(r"\b(?:maybe|possibly|suspected|estimated|unknown|unconfirmed|uncertain)\b", quote, re.I)):
            yield quote


def _deterministic_evidence(transcript: str, draft: StructuredVisitDraft,
                            mentions: dict[str, dict[str, str]]) -> dict[str, str]:
    evidence: dict[str, str] = {}
    for quote in _asserted_clauses(transcript):
        text = _normalized_numbers(quote)
        if draft.beneficiary_name and (
            normalize_transcript(quote).casefold() == draft.beneficiary_name.casefold()
            or _name(quote) == draft.beneficiary_name
        ):
            evidence.setdefault("beneficiary_name", quote)
        scalar_values = {
            "age": _extract_age(text)[0],
            "category": _extract_category(text),
            "village": _extract_village(normalize_transcript(quote)),
            "beneficiary_id": _extract_beneficiary_id(text),
        }
        for key, value in scalar_values.items():
            if value is not None and value == getattr(draft, key):
                evidence.setdefault(key, quote)
        observations = {**(_extract_bp(text)[0] or {}), **_extract_pregnancy(text)[0]}
        observations.update({key: _extract_measurement(text, key)[0] for key in _MEASUREMENTS})
        for key, value in observations.items():
            if value is not None and value == draft.observations.get(key):
                evidence.setdefault(f"observations.{key}", quote)

    if len(draft.followups) == 1:
        for quote in _clauses(transcript):
            if _NEGATION.search(quote):
                continue
            followups, ambiguities = _followups(_normalized_numbers(quote), draft.visit_date)
            if not ambiguities and followups == draft.followups:
                evidence["followups"] = quote
                break
    for service in draft.services:
        evidence[f"services.{service}"] = mentions[service]["completed"]
    if draft.observations.get("vaccination_status") == "not_given":
        evidence["observations.vaccination_status"] = mentions["vaccination"]["negated"]
    return evidence


def _extract_deterministic(request: VisitExtractionRequest, today: date | None = None) -> ExtractionResponse:
    source = normalize_transcript(request.transcript)
    text = ", ".join(_normalized_numbers(quote) for quote in _asserted_clauses(request.transcript))
    visit_date = request.visit_date or today or datetime.now(_INDIA).date()
    first_clause = next(_clauses(request.transcript), "")
    beneficiary_name = _name(source) if first_clause and not (
        _NEGATION.search(first_clause) or _PLANNING.search(first_clause)
    ) else None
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

    weight, weight_ambiguous = _extract_measurement(text, "weight_kg")
    if weight is not None:
        observations["weight_kg"] = weight
    if weight_ambiguous:
        ambiguous.append(("observations.weight_kg", "Please confirm the weight and its unit (kg)."))

    temperature, temp_ambiguous = _extract_measurement(text, "temperature_celsius")
    if temperature is not None:
        observations["temperature_celsius"] = temperature
    if temp_ambiguous:
        ambiguous.append(("observations.temperature_celsius", "Please confirm the temperature in Celsius."))

    service_mentions = _service_mentions(request.transcript)
    services, service_observations, service_conflicts = _extract_services(service_mentions)
    uncertain_services = {
        f"services.{service}" for service, statuses in service_mentions.items()
        if "completed" in statuses and len(statuses) > 1
    }
    observations.update(service_observations)
    conflicts.extend(service_conflicts)
    followup_text = ", ".join(_normalized_numbers(quote) for quote in _clauses(request.transcript)
                              if not _NEGATION.search(quote))
    followups, followup_ambiguities = _followups(followup_text, visit_date)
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
        village=_extract_village(", ".join(normalize_transcript(quote) for quote in _asserted_clauses(request.transcript))),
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
    statuses = _field_statuses(draft, set(conflicts) | uncertain_services | {field for field, _ in ambiguous})
    evidence = {
        path: quote for path, quote in _deterministic_evidence(request.transcript, draft, service_mentions).items()
        if statuses.get(path) == ExtractionFieldStatus.stated
    }
    return ExtractionResponse(
        extracted_data=draft,
        field_status=statuses,
        missing_fields=missing,
        clarification_questions=questions,
        needs_clarification=bool(questions),
        confirmation_text=confirmation,
        mode="demo",
        field_evidence=evidence,
        field_sources=dict.fromkeys(evidence, "deterministic"),
        extraction_source="deterministic",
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
    evidence_failure = groq_extraction_service.candidate_evidence_failure(
        candidate, request.transcript, base.extracted_data.visit_date,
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
    evidence = dict(base.field_evidence)
    sources = dict(base.field_sources)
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
                    evidence[path], sources[path] = quote, "groq"
                elif current != value:
                    conflicts.append(conflict_path_for[key])
            else:
                current = draft.observations.get(key)
                if current is None:
                    draft.observations[key] = value
                    evidence[path], sources[path] = quote, "groq"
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
            evidence[path], sources[path] = quote, "groq"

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
    statuses = _field_statuses(draft, uncertain)
    confirmation = _confirmation(request.language.value, draft.beneficiary_name,
                                 draft.category.value if draft.category else None, draft.age,
                                 draft.observations, draft.services, draft.followups)
    if questions:
        confirmation += " " + " ".join(questions)
    return ExtractionResponse(
        extracted_data=draft,
        field_status=statuses,
        missing_fields=draft.unresolved_fields,
        clarification_questions=questions,
        needs_clarification=bool(questions),
        confirmation_text=confirmation,
        mode="ai",
        extraction_source="groq",
        field_evidence={path: quote for path, quote in evidence.items()
                        if statuses.get(path) == ExtractionFieldStatus.stated},
        field_sources={path: source for path, source in sources.items()
                       if statuses.get(path) == ExtractionFieldStatus.stated},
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
