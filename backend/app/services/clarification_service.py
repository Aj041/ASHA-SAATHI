"""Build focused worker questions from uncertain or required extraction fields."""

from typing import Sequence


def clarifications(*, beneficiary_name: str | None, conflicts: list[str],
                   ambiguous: Sequence[tuple[str, str]], language: str) -> tuple[list[str], list[str]]:
    missing: list[str] = []
    questions: list[str] = []
    if not beneficiary_name:
        missing.append("beneficiary_name")
        questions.append({
            "en-IN": "What is the beneficiary's name?",
            "hi-IN": "लाभार्थी का नाम क्या है?",
            "kn-IN": "ಫಲಾನುಭವಿಯ ಹೆಸರು ಏನು?",
        }.get(language, "What is the beneficiary's name?"))
    for field in conflicts:
        if field not in missing:
            missing.append(field)
        questions.append({
            "observations.blood_pressure": {
                "en-IN": "Please confirm the blood pressure reading.",
                "hi-IN": "कृपया रक्तचाप की पुष्टि करें।",
                "kn-IN": "ದಯವಿಟ್ಟು ರಕ್ತದೊತ್ತಡದ ಓದನ್ನು ದೃಢಪಡಿಸಿ.",
            },
            "services.vaccination": {
                "en-IN": "Was the vaccination given or planned?",
                "hi-IN": "टीका दिया गया था या देने की योजना थी?",
                "kn-IN": "ಲಸಿಕೆ ನೀಡಲಾಗಿದೆಯೇ ಅಥವಾ ನೀಡಲು ಯೋಜಿಸಲಾಗಿದೆಯೇ?",
            },
            "age": {
                "en-IN": "Please confirm the beneficiary's age.",
                "hi-IN": "कृपया लाभार्थी की उम्र की पुष्टि करें।",
                "kn-IN": "ದಯವಿಟ್ಟು ಫಲಾನುಭವಿಯ ವಯಸ್ಸನ್ನು ದೃಢಪಡಿಸಿ.",
            },
            "observations.pregnancy_month": {
                "en-IN": "Please confirm the pregnancy duration in months.",
                "hi-IN": "कृपया गर्भावस्था की अवधि महीनों में पुष्टि करें।",
                "kn-IN": "ದಯವಿಟ್ಟು ಗರ್ಭಾವಸ್ಥೆಯ ಅವಧಿಯನ್ನು ತಿಂಗಳುಗಳಲ್ಲಿ ದೃಢಪಡಿಸಿ.",
            },
            "observations.pregnancy_weeks": {
                "en-IN": "Please confirm the pregnancy duration in weeks.",
                "hi-IN": "कृपया गर्भावस्था की अवधि सप्ताहों में पुष्टि करें।",
                "kn-IN": "ದಯವಿಟ್ಟು ಗರ್ಭಾವಸ್ಥೆಯ ಅವಧಿಯನ್ನು ವಾರಗಳಲ್ಲಿ ದೃಢಪಡಿಸಿ.",
            },
        }.get(field, {}).get(language, f"Please confirm {field.replace('.', ' ')}."))
    for field, question in ambiguous:
        if field not in missing:
            missing.append(field)
        translations = {
            "Please confirm the weight and its unit (kg).": {
                "hi-IN": "कृपया वजन और उसकी इकाई (किलोग्राम) की पुष्टि करें।",
                "kn-IN": "ದಯವಿಟ್ಟು ತೂಕ ಮತ್ತು ಅದರ ಘಟಕವನ್ನು (ಕೆಜಿ) ದೃಢಪಡಿಸಿ.",
            },
            "Please confirm the beneficiary's age.": {
                "hi-IN": "कृपया लाभार्थी की उम्र की पुष्टि करें।",
                "kn-IN": "ದಯವಿಟ್ಟು ಫಲಾನುಭವಿಯ ವಯಸ್ಸನ್ನು ದೃಢಪಡಿಸಿ.",
            },
            "Please confirm the pregnancy duration in months.": {
                "hi-IN": "कृपया गर्भावस्था की अवधि महीनों में पुष्टि करें।",
                "kn-IN": "ದಯವಿಟ್ಟು ಗರ್ಭಾವಸ್ಥೆಯ ಅವಧಿಯನ್ನು ತಿಂಗಳುಗಳಲ್ಲಿ ದೃಢಪಡಿಸಿ.",
            },
            "Please confirm the pregnancy duration in weeks.": {
                "hi-IN": "कृपया गर्भावस्था की अवधि सप्ताहों में पुष्टि करें।",
                "kn-IN": "ದಯವಿಟ್ಟು ಗರ್ಭಾವಸ್ಥೆಯ ಅವಧಿಯನ್ನು ವಾರಗಳಲ್ಲಿ ದೃಢಪಡಿಸಿ.",
            },
            "Please confirm the temperature in Celsius.": {
                "hi-IN": "कृपया तापमान की पुष्टि सेल्सियस में करें।",
                "kn-IN": "ದಯವಿಟ್ಟು ಸೆಲ್ಸಿಯಸ್‌ನಲ್ಲಿನ ತಾಪಮಾನವನ್ನು ದೃಢಪಡಿಸಿ.",
            },
            "What is the date of the next checkup?": {
                "hi-IN": "अगली जांच की तारीख क्या है?",
                "kn-IN": "ಮುಂದಿನ ತಪಾಸಣೆಯ ದಿನಾಂಕ ಯಾವುದು?",
            },
            "Please confirm the next visit date.": {
                "hi-IN": "कृपया अगली मुलाकात की तारीख की पुष्टि करें।",
                "kn-IN": "ದಯವಿಟ್ಟು ಮುಂದಿನ ಭೇಟಿಯ ದಿನಾಂಕವನ್ನು ದೃಢಪಡಿಸಿ.",
            },
            "Please confirm the next visit date (day/month/year).": {
                "hi-IN": "कृपया अगली मुलाकात की तारीख (दिन/महीना/वर्ष) की पुष्टि करें।",
                "kn-IN": "ದಯವಿಟ್ಟು ಮುಂದಿನ ಭೇಟಿಯ ದಿನಾಂಕವನ್ನು (ದಿನ/ತಿಂಗಳು/ವರ್ಷ) ದೃಢಪಡಿಸಿ.",
            },
        }
        questions.append(translations.get(question, {}).get(language, question))
    return missing, questions
