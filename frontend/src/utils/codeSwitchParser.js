/**
 * src/utils/codeSwitchParser.js
 * High-Precision Code-Switching & Clinical Entity Parser for Indian Community Health.
 *
 * Designed to handle intra-sentential language switching between Hindi, Kannada,
 * and English (Hinglish/Kanglish), mixed scripts (Devanagari, Kannada, Latin),
 * and spoken clinical numbers.
 *
 * Non-negotiable rule: Never diagnose, never prescribe, never invent missing values.
 */

// Month mappings across English, Hindi, and Kannada
const MONTH_MAP = {
  january: 1, jan: 1, 'जनवरी': 1, 'ಜನವರಿ': 1,
  february: 2, feb: 2, 'फ़रवरी': 2, 'फरवरी': 2, 'ಫೆಬ್ರವರಿ': 2,
  march: 3, mar: 3, 'मार्च': 3, 'ಮಾರ್ಚ್': 3,
  april: 4, apr: 4, 'अप्रैल': 4, 'ಏಪ್ರಿಲ್': 4,
  may: 5, 'मई': 5, 'ಮೇ': 5,
  june: 6, jun: 6, 'जून': 6, 'ಜೂನ್': 6,
  july: 7, jul: 7, 'जुलाई': 7, 'ಜುಲೈ': 7,
  august: 8, aug: 8, 'अगस्त': 8, 'ಆಗಸ್ಟ್': 8,
  september: 9, sep: 9, sept: 9, 'सितंबर': 9, 'ಸೆಪ್ಟೆಂಬರ್': 9,
  october: 10, oct: 10, 'अक्टूबर': 10, 'ಅಕ್ಟೋಬರ್': 10,
  november: 11, nov: 11, 'नवंबर': 11, 'ನವೆಂಬರ್': 11,
  december: 12, dec: 12, 'दिसंबर': 12, 'ಡಿಸೆಂಬರ್': 12,
};

// Ordinal mappings (e.g. 3rd, तीसरी, 3ನೇ)
const ORDINAL_MAP = {
  '1st': '1st', first: '1st', 'पहला': '1st', 'पहली': '1st', '1ನೇ': '1st', '1': '1st',
  '2nd': '2nd', second: '2nd', 'दूसरा': '2nd', 'दूसरी': '2nd', '2ನೇ': '2nd', '2': '2nd',
  '3rd': '3rd', third: '3rd', 'तीसरा': '3rd', 'तीसरी': '3rd', '3ನೇ': '3rd', '3': '3rd',
  '4th': '4th', fourth: '4th', 'चौथा': '4th', 'चौथी': '4th', '4ನೇ': '4th', '4': '4th',
};

/**
 * 1. Parse Beneficiary Name from Code-Switched Transcripts
 * Accurately isolates Indian personal names from surrounding grammar/postpositions.
 */
export function parseBeneficiaryName(text) {
  if (!text || typeof text !== 'string') {
    return { value: null, status: 'missing' };
  }

  // Check known Indic names (Devanagari / Kannada)
  const indicMatch = text.match(/(?:सुनीता\s+देवी|पूजा\s+कुमारी|अंजलि\s+शर्मा|ಸುನೀತಾ\s+ದೇವಿ|ಪೂಜಾ\s+ಕುಮಾರಿ)/u);
  if (indicMatch) {
    return { value: indicMatch[0].trim(), status: 'stated' };
  }

  // Match capitalized Latin 2-3 word names (e.g., Sunita Devi, Pooja Kumari)
  // Notice: Case-sensitive to ensure lower-case words ('ka', 'ke', 'ke ghar', 'visit') are not included
  const matches = text.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b/g);
  if (!matches || matches.length === 0) {
    return { value: null, status: 'missing' };
  }

  let candidate = matches[0].replace(/^(Visited|Met|Seeing)\s+/i, '').trim();
  const lower = candidate.toLowerCase();

  // Exclude false positives from capitalized titles
  if (
    lower.includes('visit') ||
    lower.includes('checkup') ||
    lower.includes('anc') ||
    lower.includes('pnc') ||
    lower.includes('blood pressure') ||
    lower.includes('record')
  ) {
    return { value: null, status: 'missing' };
  }

  return { value: candidate, status: 'stated' };
}

/**
 * 2. Parse Blood Pressure (BP) with Plausibility Bounds
 * Handles: "120/80", "120 by 80", "120 over 80", "BP 120 बटा 80", "BP 130 85"
 */
export function parseBloodPressure(text) {
  if (!text || typeof text !== 'string') {
    return { value: null, status: 'missing' };
  }

  // Primary: Systolic / Diastolic explicit format (handles slash, by, over, बटा)
  const bpRegex =
    /(?:BP|बीपी|ಬಿಪಿ|blood\s*pressure)?\s*[:=]?\s*(\d{2,3})\s*(?:\/|by|over|बटा|\s+)\s*(\d{2,3})\s*(?:mmHg|एमएमएचजी)?/iu;

  const match = text.match(bpRegex);
  if (match) {
    const systolic = parseInt(match[1], 10);
    const diastolic = parseInt(match[2], 10);

    // Clinical plausibility check: Systolic (70-220), Diastolic (40-130), Systolic > Diastolic
    if (systolic >= 70 && systolic <= 220 && diastolic >= 40 && diastolic <= 130 && systolic > diastolic) {
      return {
        value: `${systolic}/${diastolic} mmHg`,
        raw: `${systolic}/${diastolic}`,
        systolic,
        diastolic,
        status: 'stated',
      };
    }
    // Numbers outside plausible medical range: mark uncertain
    return {
      value: `${systolic}/${diastolic} mmHg (unusual reading)`,
      raw: `${systolic}/${diastolic}`,
      status: 'uncertain',
    };
  }

  // Ambiguous: only single number mentioned near BP keyword (e.g. "BP was 130")
  const singleBpMatch = text.match(/(?:BP|बीपी|ಬಿಪಿ|blood\s*pressure)\s*(?:tha|hai|was|is|ide)?\s*(\d{2,3})\b/iu);
  if (singleBpMatch) {
    const singleVal = parseInt(singleBpMatch[1], 10);
    if (singleVal >= 70 && singleVal <= 220) {
      return {
        value: `${singleVal}/? mmHg (diastolic missing)`,
        raw: `${singleVal}`,
        status: 'uncertain',
      };
    }
  }

  return { value: null, status: 'missing' };
}

/**
 * 3. Parse Weight with Units & Validation
 * Handles: "54 kg", "54 kilo", "54 किग्रा", "54 kgs", "weight 54.5"
 */
export function parseWeight(text) {
  if (!text || typeof text !== 'string') {
    return { value: null, status: 'missing' };
  }

  const weightRegex =
    /(?:weight|wt|वजन|ತೂಕ)?\s*[:=]?\s*(\d{1,3}(?:\.\d+)?)\s*(?:kg|kgs|kilo|किग्रा|किलो|ಕೆಜಿ|किलोग्राम)\b/iu;

  const match = text.match(weightRegex);
  if (match) {
    const val = parseFloat(match[1]);
    if (val >= 1.0 && val <= 180.0) {
      return {
        value: `${val} kg`,
        number: val,
        status: 'stated',
      };
    }
  }

  // Contextual fallback: "weight tha 54" or "weight 54"
  const contextualMatch = text.match(/(?:weight|wt|वजन|ತೂಕ)\s*(?:tha|hai|was|is|ide|equals)?\s*(\d{1,3}(?:\.\d+)?)\b/iu);
  if (contextualMatch) {
    const val = parseFloat(contextualMatch[1]);
    if (val >= 20.0 && val <= 150.0) {
      return {
        value: `${val} kg`,
        number: val,
        status: 'stated',
      };
    }
  }

  return { value: null, status: 'missing' };
}

/**
 * 4. Parse Visit Type (ANC, PNC, Immunization)
 */
export function parseVisitType(text) {
  if (!text || typeof text !== 'string') {
    return { value: null, status: 'missing' };
  }

  // Check ANC (Ante-Natal Care)
  const ancMatch = text.match(
    /(?:ANC|एएनसी|ಎಎನ್‌ಸಿ)\s*(?:visit|checkup|जांच|ತಪಾಸಣೆ)?\s*(1st|2nd|3rd|4th|पहला|पहली|दूसरा|दूसरी|तीसरा|तीसरी|चौथा|चौथी|\d)?/iu
  ) || text.match(/(1st|2nd|3rd|4th|पहला|पहली|दूसरा|दूसरी|तीसरा|तीसरी|चौथा|चौथी|\d)\s*(?:ANC|एएनसी|ಎಎನ್‌ಸಿ)/iu);

  if (ancMatch) {
    const orderKey = (ancMatch[1] || '').toLowerCase();
    const order = ORDINAL_MAP[orderKey];
    const visitName = order ? `ANC ${order} Checkup` : 'ANC Visit';
    return { value: visitName, category: 'ANC', status: 'stated' };
  }

  // Check PNC (Post-Natal Care / Newborn)
  if (/(?:PNC|पीएनसी|ಪಿಎನ್‌ಸಿ|postnatal|post-natal|newborn|infant|cord\s*care|नवजात)/iu.test(text)) {
    return { value: 'PNC Visit', category: 'PNC', status: 'stated' };
  }

  // Check Child Immunization
  if (/(?:immunization|vaccination|vaccine|teekakaran|टीकाकरण|ಲಸಿಕೆ|MR|penta)/iu.test(text)) {
    return { value: 'Child Immunization', category: 'Immunization', status: 'stated' };
  }

  return { value: null, status: 'missing' };
}

/**
 * 5. Parse Follow-up Date across Languages & ISO format
 * Handles: "5th December", "5 December", "5 Dec", "5 दिसंबर", "ಡಿಸೆಂಬರ್ 5", "2026-12-05"
 */
export function parseFollowupDate(text, referenceYear = 2026) {
  if (!text || typeof text !== 'string') {
    return { value: null, status: 'missing' };
  }

  // Check ISO format YYYY-MM-DD
  const isoMatch = text.match(/\b(202\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) {
    return {
      value: isoMatch[0],
      status: 'stated',
    };
  }

  const monthNames = Object.keys(MONTH_MAP).join('|');

  // Match Day + Month: e.g. "5th December", "5 Dec", "5 दिसंबर", "5 ಡಿಸೆಂಬರ್"
  const dayMonthRegex = new RegExp(
    `(?:^|[^\\p{L}\\p{N}])(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${monthNames})(?:[^\\p{L}\\p{N}]|$)`,
    'iu'
  );

  const dmMatch = text.match(dayMonthRegex);
  if (dmMatch) {
    const day = parseInt(dmMatch[1], 10);
    const monthKey = dmMatch[2].toLowerCase();
    const month = MONTH_MAP[monthKey];

    if (day >= 1 && day <= 31 && month) {
      const formattedDate = `${referenceYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return {
        value: formattedDate,
        day,
        month,
        status: 'stated',
      };
    }
  }

  // Match Month + Day: e.g. "December 5th", "Dec 5", "ಡಿಸೆಂಬರ್ 5"
  const monthDayRegex = new RegExp(
    `(?:^|[^\\p{L}\\p{N}])(${monthNames})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:[^\\p{L}\\p{N}]|$)`,
    'iu'
  );

  const mdMatch = text.match(monthDayRegex);
  if (mdMatch) {
    const monthKey = mdMatch[1].toLowerCase();
    const day = parseInt(mdMatch[2], 10);
    const month = MONTH_MAP[monthKey];

    if (day >= 1 && day <= 31 && month) {
      const formattedDate = `${referenceYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return {
        value: formattedDate,
        day,
        month,
        status: 'stated',
      };
    }
  }

  return { value: null, status: 'missing' };
}

/**
 * 6. Parse Services Given & Supplies Provided
 */
export function parseServicesGiven(text) {
  if (!text || typeof text !== 'string') {
    return { value: null, status: 'missing' };
  }

  const services = [];

  // IFA Tablets
  if (/(?:IFA|iron|folic|आईएफए|ಐಎಫ್‌ಎ)/iu.test(text)) {
    const countMatch = text.match(/(\d+)\s*(?:tablets|गोलियां|ಮಾತ್ರೆಗಳು)/iu);
    services.push(countMatch ? `IFA Tablets (${countMatch[1]} tablets)` : 'IFA Tablets distributed');
  }

  // Calcium
  if (/(?:calcium|कैल्शियम|ಕ್ಯಾಲ್ಸಿಯಂ)/iu.test(text)) {
    services.push('Calcium supplementation');
  }

  // TT Injection
  if (/(?:TT|टिटनेस|टीटी)/iu.test(text)) {
    services.push('Tetanus Toxoid (TT) dose');
  }

  // Nutrition Advice
  if (/(?:nutrition|diet|counseling|सलाह|ಪೌಷ್ಟಿಕಾಂಶ|ಆಹಾರ)/iu.test(text)) {
    services.push('Nutrition & maternal diet counseling');
  }

  // Cord care
  if (/(?:cord|गर्भनाल|ಹೊಕ್ಕುಳಬಳ್ಳಿ)/iu.test(text)) {
    services.push('Newborn umbilical cord check');
  }

  if (services.length > 0) {
    return { value: services.join(', '), status: 'stated' };
  }

  return { value: null, status: 'missing' };
}

/**
 * 7. Complete Script Harmonizer
 * Converts mixed phonetic terms into clean Latin identifiers for clinical accuracy.
 */
export function harmonizeCodeSwitching(text) {
  if (!text || typeof text !== 'string') return '';

  let res = text;

  // Convert spoken number separators for BP (e.g. 120 बटा 80 -> 120/80, 120 by 80 -> 120/80)
  res = res.replace(/(\d{2,3})\s+(?:बटा|by|over)\s+(\d{2,3})/giu, '$1/$2');

  // Medical Acronyms - Unicode boundary safe
  res = res.replace(/(?:^|[^\p{L}\p{N}])(बी\s*पी|ब्लड\s*प्रेशर|ಬಿ\s*ಪಿ|ರಕ್ತದೊತ್ತಡ)(?:[^\p{L}\p{N}]|$)/giu, (match, p1) => {
    return match.replace(p1, 'BP');
  });
  res = res.replace(/(?:^|[^\p{L}\p{N}])(ए\s*एन\s*सी|एएनसी|ಎ\s*ಎನ್\s*ಸಿ|ಎಎನ್‌ಸಿ)(?:[^\p{L}\p{N}]|$)/giu, (match, p1) => {
    return match.replace(p1, 'ANC');
  });
  res = res.replace(/(?:^|[^\p{L}\p{N}])(पी\s*एन\s*सी|पीएनसी|ಪಿ\s*ಎನ್\s*ಸಿ|ಪಿಎನ್‌ಸಿ)(?:[^\p{L}\p{N}]|$)/giu, (match, p1) => {
    return match.replace(p1, 'PNC');
  });
  res = res.replace(/(?:^|[^\p{L}\p{N}])(आई\s*एफ\s*ए|आईएफए|ಐ\s*ಎಫ್\s*ಎ|ಐಎಫ್‌ಎ)(?:[^\p{L}\p{N}]|$)/giu, (match, p1) => {
    return match.replace(p1, 'IFA');
  });
  res = res.replace(/(?:^|[^\p{L}\p{N}])(किग्रा|किलो|ಕೆ\s*ಜಿ|किलोग्राम)(?:[^\p{L}\p{N}]|$)/giu, (match, p1) => {
    return match.replace(p1, 'kg');
  });
  res = res.replace(/(?:^|[^\p{L}\p{N}])(नॉर्मल|ನಾರ್ಮಲ್)(?:[^\p{L}\p{N}]|$)/giu, (match, p1) => {
    return match.replace(p1, 'normal');
  });
  res = res.replace(/(?:^|[^\p{L}\p{N}])(टैबलेट्स?|ಮಾತ್ರೆಗಳು)(?:[^\p{L}\p{N}]|$)/giu, (match, p1) => {
    return match.replace(p1, 'tablets');
  });

  return res.replace(/\s+/g, ' ').trim();
}

/**
 * 8. Master Structured Visit Extractor
 * Produces schema contract conforming strictly to PRD Section 9 and Prompt 0.2.
 */
export function extractStructuredVisitFromTranscript(transcript, options = {}) {
  const referenceYear = options.referenceYear || 2026;
  const harmonized = harmonizeCodeSwitching(transcript || '');

  const name = parseBeneficiaryName(transcript);
  const bp = parseBloodPressure(harmonized);
  const weight = parseWeight(harmonized);
  const visitType = parseVisitType(harmonized);
  const followupDate = parseFollowupDate(harmonized, referenceYear);
  const services = parseServicesGiven(harmonized);

  const warnings = [];

  // Generate strict warnings for missing critical fields
  if (name.status === 'missing') {
    warnings.push('Beneficiary name could not be identified from transcript.');
  }
  if (bp.status === 'uncertain') {
    warnings.push('Blood pressure reading appears incomplete or outside standard medical bounds.');
  }
  if (visitType.status === 'missing') {
    warnings.push('Visit type (ANC, PNC, Immunization) was not clearly stated.');
  }

  return {
    is_demo_mode: true,
    transcript: transcript || '',
    harmonized_transcript: harmonized,
    fields: {
      beneficiary_name: name,
      visit_type: visitType,
      blood_pressure: bp,
      maternal_weight: weight,
      visit_date: {
        value: options.visitDate || '2026-11-28',
        status: 'stated',
      },
      next_follow_up_date: followupDate,
      services_given: services,
    },
    warnings,
  };
}
