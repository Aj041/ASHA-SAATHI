/**
 * src/config/readBack.js
 * Single source of truth for TTS Read-Back configuration and speech generation.
 *
 * LOCKED DECISION:
 * - Read-back fields (kept in one config constant):
 *   beneficiary name, visit date, measurements with units (BP, weight), next follow-up date.
 * - Missing values are shown as missing. Never show or read a missing value as zero.
 * - Corrections are tap-to-edit only. After any correction, the read-back text is regenerated
 *   from the corrected values before saving.
 */

export const READ_BACK_FIELDS = [
  'beneficiary_name',
  'visit_date',
  'blood_pressure',
  'maternal_weight',
  'next_follow_up_date',
];

/**
 * Human-readable labels and unit formatters for read-back
 */
export const READ_BACK_METRICS = {
  beneficiary_name: {
    label: 'Beneficiary Name',
    format: (val) => val,
  },
  visit_date: {
    label: 'Visit Date',
    format: (val) => val,
  },
  blood_pressure: {
    label: 'Blood Pressure',
    format: (val) => (val ? `blood pressure ${val}` : null),
  },
  maternal_weight: {
    label: 'Weight',
    format: (val) => {
      if (!val || val === '0' || val === 0) return null;
      const str = String(val).toLowerCase();
      return str.includes('kg') ? `weight ${val}` : `weight ${val} kilograms`;
    },
  },
  next_follow_up_date: {
    label: 'Next Follow-up Date',
    format: (val) => (val ? `next follow-up on ${val}` : null),
  },
};

/**
 * Generates natural read-back text from structured fields for speech synthesis.
 * Honors the zero-hallucination constraint: missing fields are omitted or reported
 * as not recorded, and never read as zero.
 *
 * @param {Object} fields - Extracted or edited fields object { key: { value, status } }
 * @param {string} langCode - Language code ('en-IN', 'hi-IN', 'kn-IN', etc.)
 * @returns {string} The natural language text ready for SpeechSynthesis
 */
export function generateReadBackText(fields = {}, langCode = 'hi-IN') {
  if (!fields) return '';

  const getVal = (key) => {
    const item = fields[key];
    if (!item) return null;
    const v = typeof item === 'object' && item !== null && 'value' in item ? item.value : item;
    const s = typeof item === 'object' && item !== null && 'status' in item ? item.status : null;
    if (s === 'missing' || v === null || v === undefined || v === '') return null;
    return String(v).trim();
  };

  const name = getVal('beneficiary_name');
  const date = getVal('visit_date');
  const bp = getVal('blood_pressure');
  const weight = getVal('maternal_weight');
  const nextDate = getVal('next_follow_up_date');

  const isHindi = langCode === 'hi-IN' || langCode === 'hi-en';
  const isKannada = langCode === 'kn-IN' || langCode === 'kn-en';

  if (isHindi) {
    const parts = [];
    if (name) parts.push(`लाभार्थी ${name}`);
    if (date) parts.push(`भेंट की तारीख ${date}`);
    if (bp) parts.push(`रक्तचाप ${bp}`);
    if (weight && weight !== '0') parts.push(`वजन ${weight} किलोग्राम`);
    if (nextDate) parts.push(`अगला फॉलो-अप ${nextDate}`);

    if (parts.length === 0) {
      return 'कोई पुष्ट जानकारी दर्ज नहीं की गई है।';
    }
    return `पुष्टि हेतु विवरण: ${parts.join(', ')}। कृपया जांचें।`;
  }

  if (isKannada) {
    const parts = [];
    if (name) parts.push(`ಫಲಾನುಭವಿ ${name}`);
    if (date) parts.push(`ಭೇಟಿ ದಿನಾಂಕ ${date}`);
    if (bp) parts.push(`ರಕ್ತದೊತ್ತಡ ${bp}`);
    if (weight && weight !== '0') parts.push(`ತೂಕ ${weight} ಕೆಜಿ`);
    if (nextDate) parts.push(`ಮುಂದಿನ ಭೇಟಿ ${nextDate}`);

    if (parts.length === 0) {
      return 'ಯಾವುದೇ ವಿವರ ದಾಖಲಾಗಿಲ್ಲ.';
    }
    return `ದೃಢೀಕರಣಕ್ಕಾಗಿ ವಿವರಗಳು: ${parts.join(', ')}. ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ.`;
  }

  // English fallback
  const parts = [];
  if (name) parts.push(`Beneficiary ${name}`);
  if (date) parts.push(`visit date ${date}`);
  if (bp) parts.push(`blood pressure ${bp}`);
  if (weight && weight !== '0') {
    const wStr = weight.toLowerCase().includes('kg') ? weight : `${weight} kg`;
    parts.push(`weight ${wStr}`);
  }
  if (nextDate) parts.push(`next follow-up on ${nextDate}`);

  if (parts.length === 0) {
    return 'No confirmed fields recorded for this visit.';
  }

  return `Confirming visit details: ${parts.join(', ')}. Please verify.`;
}
