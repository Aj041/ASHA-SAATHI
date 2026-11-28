"""Conservative transcript normalization and supported number-word parsing."""

import re
import unicodedata


_DIGIT_TRANSLATION = {
    # Hindi digits
    "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
    "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
    # Kannada digits
    "೦": "0", "೧": "1", "೨": "2", "೩": "3", "೪": "4",
    "೫": "5", "೬": "6", "೭": "7", "೮": "8", "೯": "9",
}

_NUMBERS = {
    # English (common ASR forms)
    "zero": 0, "oh": 0, "one": 1, "two": 2, "three": 3, "four": 4,
    "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9,
    "ten": 10, "eleven": 11, "twelve": 12, "thirteen": 13, "fourteen": 14,
    "fifteen": 15, "sixteen": 16, "seventeen": 17, "eighteen": 18,
    "nineteen": 19, "twenty": 20, "thirty": 30, "forty": 40, "fifty": 50,
    "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90,
    "hundred": 100,
    # Hindi: frequently spoken forms and transliterations
    "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5,
    "छह": 6, "सात": 7, "आठ": 8, "नौ": 9, "दस": 10,
    "ग्यारह": 11, "बारह": 12, "तेरह": 13, "चौदह": 14, "पंद्रह": 15,
    "सोलह": 16, "सत्रह": 17, "अठारह": 18, "उन्नीस": 19,
    "बीस": 20, "इक्कीस": 21, "पच्चीस": 25, "तीस": 30, "चालीस": 40,
    "पचास": 50, "साठ": 60, "सत्तर": 70, "अस्सी": 80, "नब्बे": 90,
    "सौ": 100,
    # Kannada: frequently spoken forms
    "ಒಂದು": 1, "ಎರಡು": 2, "ಮೂರು": 3, "ನಾಲ್ಕು": 4, "ಐದು": 5,
    "ಆರು": 6, "ಏಳು": 7, "ಎಂಟು": 8, "ಒಂಬತ್ತು": 9, "ಹತ್ತು": 10,
    "ಹನ್ನೊಂದು": 11, "ಹನ್ನೆರಡು": 12, "ಹದಿಮೂರು": 13, "ಹದಿನಾಲ್ಕು": 14,
    "ಹದಿನೈದು": 15, "ಹದಿನಾರು": 16, "ಹದಿನೇಳು": 17, "ಹದಿನೆಂಟು": 18,
    "ಹತ್ತೊಂಬತ್ತು": 19, "ಇಪ್ಪತ್ತು": 20, "ಇಪ್ಪತ್ತೆಂಟು": 28, "ಮೂವತ್ತು": 30,
    "ನಲವತ್ತು": 40, "ಐವತ್ತು": 50, "ಅರವತ್ತು": 60, "ಎಪ್ಪತ್ತು": 70,
    "ಎಂಭತ್ತು": 80, "ಎಂಬತ್ತು": 80, "ತೊಂಬತ್ತು": 90, "ನೂರು": 100,
    # Common romanized Hindi/Kannada words
    "ek": 1, "do": 2, "teen": 3, "char": 4, "paanch": 5, "chhe": 6,
    "saat": 7, "aath": 8, "nau": 9, "das": 10, "bees": 20,
    "tees": 30, "chaalis": 40, "pachaas": 50, "saath": 60,
    "sattar": 70, "assi": 80, "nabbe": 90,
    # Common Latin-script Kannada number words used in code-mixed dictation.
    "ondu": 1, "eradu": 2, "mooru": 3, "naalku": 4, "naalu": 4,
    "aidu": 5, "aivu": 5, "aaru": 6, "elu": 7, "yelu": 7,
    "entu": 8, "ombattu": 9, "hattu": 10,
}


def normalize_transcript(text: str) -> str:
    """Normalize spacing, punctuation, and Unicode digits without changing meaning."""
    text = unicodedata.normalize("NFKC", text).translate(str.maketrans(_DIGIT_TRANSLATION))
    text = text.replace("／", "/").replace("⁄", "/").replace("，", ",")
    text = text.replace("。", ".").replace("؛", ";")
    text = re.sub(r"[\t\r\n]+", " ", text)
    text = re.sub(r"\s*([,;:!?])\s*", r"\1 ", text)
    return re.sub(r"\s+", " ", text).strip()


def number_value(expression: str) -> int | float | None:
    """Parse a bounded number expression; return None for unsupported wording."""
    raw = normalize_transcript(expression).strip(" .,:;!?-").casefold()
    if not raw:
        return None
    # Decimal phrases are accepted only where the wording is explicit.
    decimal_match = re.fullmatch(r"(.+?)\s+(?:point|ಪಾಯಿಂಟ್|दशमलव)\s+(.+)", raw)
    if decimal_match:
        left = number_value(decimal_match.group(1))
        right = number_value(decimal_match.group(2))
        if left is not None and right is not None and 0 <= right <= 9:
            return float(f"{int(left)}.{int(right)}")
        return None
    if re.fullmatch(r"\d+(?:\.\d+)?", raw):
        return float(raw) if "." in raw else int(raw)

    words = re.findall(r"[\w]+", raw, flags=re.UNICODE)
    if not words:
        return None
    if all(word.isdigit() for word in words):
        return int("".join(words))
    values = []
    for word in words:
        value = _NUMBERS.get(word)
        if value is None:
            return None
        values.append(value)
    if len(values) == 1:
        return values[0]
    # Spoken blood pressure often says "one twenty over eighty".
    if len(values) == 2 and values[0] < 10 and 10 <= values[1] < 100:
        return values[0] * 100 + values[1]
    total = 0
    current = 0
    for value in values:
        if value == 100:
            current = max(current, 1) * 100
            total += current
            current = 0
        elif value >= 20 and value % 10 == 0 and current == 0:
            current += value
        else:
            current += value
    result = total + current
    return result if result <= 9999 else None


def replace_number_words(text: str) -> str:
    """Replace only known whole number phrases, longest phrases first."""
    result = text
    # Hyphens between spoken number words are commonly emitted by speech recognition.
    result = re.sub(r"(?<=[A-Za-z])-(?=[A-Za-z])", " ", result)
    # Explicit two-token spoken forms that are common in measurements.
    compounds = {
        "one twenty": "120", "one thirty": "130", "one eighteen": "118",
        "one ten": "110", "one forty": "140", "two twenty": "220",
        "ಒಂದು ನೂರು ಇಪ್ಪತ್ತು": "120", "एक सौ बीस": "120",
        "एक सौ तीस": "130", "ಒಂದು ನೂರು ಮೂವತ್ತು": "130",
    }
    for phrase, value in sorted(compounds.items(), key=lambda pair: len(pair[0]), reverse=True):
        result = re.sub(re.escape(phrase), value, result, flags=re.IGNORECASE)
    pattern = r"(?<!\w)(?:" + "|".join(re.escape(word) for word in sorted(_NUMBERS, key=len, reverse=True)) + r")(?!\w)"
    result = re.sub(pattern, lambda match: str(_NUMBERS[match.group(0).casefold()]), result, flags=re.IGNORECASE)
    result = re.sub(r"\b(\d{1,2})\s+(?:and\s+)?100\s+(\d{1,2})\b", lambda m: str(int(m.group(1)) * 100 + int(m.group(2))), result)
    result = re.sub(r"\b(\d)\s+100\b", lambda m: str(int(m.group(1)) * 100), result)
    result = re.sub(r"\b([2-9]0)\s+([1-9])\b", lambda m: str(int(m.group(1)) + int(m.group(2))), result)
    result = re.sub(r"\b(\d+)\s+point\s+(\d+)\b", r"\1.\2", result)
    return result
