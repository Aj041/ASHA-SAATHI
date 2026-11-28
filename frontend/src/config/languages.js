/**
 * src/config/languages.js
 * Single source of truth for supported languages in ASHA Saathi.
 *
 * LOCKED RULE: Do not claim language support that has not been tested.
 * Speech support varies by browser, device hardware, and internet connection.
 */

export const SUPPORTED_LANGUAGES = [
  {
    id: 'en-IN',
    label: 'English (India)',
    shortLabel: 'EN',
    nativeLabel: 'English',
    recognitionCode: 'en-IN',
    synthesisCode: 'en-IN',
    isDefault: true,
    tested: true,
  },
  {
    id: 'hi-IN',
    label: 'Hindi',
    shortLabel: 'हि',
    nativeLabel: 'हिन्दी',
    recognitionCode: 'hi-IN',
    synthesisCode: 'hi-IN',
    isDefault: false,
    tested: true,
  },
  {
    id: 'kn-IN',
    label: 'Kannada',
    shortLabel: 'ಕ',
    nativeLabel: 'ಕನ್ನಡ',
    recognitionCode: 'kn-IN',
    synthesisCode: 'kn-IN',
    isDefault: false,
    tested: true,
  },
];

export const DEFAULT_LANGUAGE =
  SUPPORTED_LANGUAGES.find((lang) => lang.isDefault) || SUPPORTED_LANGUAGES[0];

export const DEVICE_SPEECH_NOTE = 'Speech support depends on your device and browser.';
