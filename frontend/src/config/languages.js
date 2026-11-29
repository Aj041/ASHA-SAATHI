/**
 * src/config/languages.js
 * Single source of truth for supported languages and code-switching modes in ASHA Saathi.
 *
 * Supports:
 * - en-IN: English (India)
 * - hi-IN: Hindi (हिन्दी)
 * - kn-IN: Kannada (ಕನ್ನಡ)
 * - hi-en: Hinglish / Mixed (हिन्दी + English) - realistic Indian code-switching
 * - kn-en: Kanglish / Mixed (ಕನ್ನಡ + English)
 */

export const SUPPORTED_LANGUAGES = [
  {
    id: 'hi-en',
    label: 'Hinglish (हिन्दी + English)',
    shortLabel: 'हिंग्लिश',
    nativeLabel: 'Hinglish (Mixed)',
    recognitionCode: 'hi-IN',
    synthesisCode: 'hi-IN',
    isMixed: true,
    isDefault: true,
    tested: true,
    description: 'Natural code-switching as spoken by ASHA workers in North & Central India.',
    sampleTranscript: 'Sunita Devi ka ANC 3rd checkup kiya. BP 120/80 normal tha. IFA tablets diya aur next follow-up 5th December ko schedule kiya.',
  },
  {
    id: 'kn-en',
    label: 'Kanglish (ಕನ್ನಡ + English)',
    shortLabel: 'ಕಂಗ್ಲಿಷ್',
    nativeLabel: 'Kanglish (Mixed)',
    recognitionCode: 'kn-IN',
    synthesisCode: 'kn-IN',
    isMixed: true,
    isDefault: false,
    tested: true,
    description: 'Natural code-switching as spoken by ASHA workers in Karnataka.',
    sampleTranscript: 'Sunita Devi avara manege ANC visit madidevu. BP check madi 120/80 normal ide. IFA tablets kottu next visit December 5th ge fix madidevu.',
  },
  {
    id: 'en-IN',
    label: 'English (India)',
    shortLabel: 'EN',
    nativeLabel: 'English',
    recognitionCode: 'en-IN',
    synthesisCode: 'en-IN',
    isMixed: false,
    isDefault: false,
    tested: true,
    description: 'Standard Indian English for medical and visit reporting.',
    sampleTranscript: 'Visited Sunita Devi today. ANC 3rd visit. Blood pressure was normal 120/80. Gave IFA tablets and scheduled next visit on 5th December.',
  },
  {
    id: 'hi-IN',
    label: 'Hindi',
    shortLabel: 'हि',
    nativeLabel: 'हिन्दी',
    recognitionCode: 'hi-IN',
    synthesisCode: 'hi-IN',
    isMixed: false,
    isDefault: false,
    tested: true,
    description: 'Shuddh Hindi visit summary.',
    sampleTranscript: 'आज सुनीता देवी से मिले। एएनसी तीसरी जांच। रक्तचाप सामान्य 120/80 था। आईएफए गोलियां दीं और अगली भेंट 5 दिसंबर तय की।',
  },
  {
    id: 'kn-IN',
    label: 'Kannada',
    shortLabel: 'ಕ',
    nativeLabel: 'ಕನ್ನಡ',
    recognitionCode: 'kn-IN',
    synthesisCode: 'kn-IN',
    isMixed: false,
    isDefault: false,
    tested: true,
    description: 'Kannada visit summary.',
    sampleTranscript: 'ಇಂದು ಸುನೀತಾ ದೇವಿ ಅವರ ಮನೆಗೆ ಭೇಟಿ ನೀಡಿದೆವು. ಎಎನ್‌ಸಿ 3ನೇ ತಪಾಸಣೆ. ರಕ್ತದೊತ್ತಡ 120/80 ಸಾಮಾನ್ಯವಾಗಿದೆ. ಐಎಫ್‌ಎ ಮಾತ್ರೆಗಳನ್ನು ನೀಡಿದೆವು.',
  },
];

export const DEFAULT_LANGUAGE =
  SUPPORTED_LANGUAGES.find((lang) => lang.isDefault) || SUPPORTED_LANGUAGES[0];

export const DEVICE_SPEECH_NOTE =
  'Speech recognition depends on your browser, device and network. You can always type the transcript. Hinglish and Kanglish are available as typed or preset input.';
