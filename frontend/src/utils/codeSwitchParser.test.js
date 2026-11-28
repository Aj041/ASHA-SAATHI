import test from 'node:test';
import assert from 'node:assert/strict';

import {
  parseBeneficiaryName,
  parseBloodPressure,
  parseWeight,
  parseVisitType,
  parseFollowupDate,
  parseServicesGiven,
  harmonizeCodeSwitching,
  extractStructuredVisitFromTranscript,
} from './codeSwitchParser.js';

test('1. Beneficiary Name Extraction from Mixed Language', async (t) => {
  await t.test('extracts name with Hindi postposition (ka/ke)', () => {
    const res = parseBeneficiaryName('Sunita Devi ka ANC 3rd checkup kiya.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, 'Sunita Devi');
  });

  await t.test('extracts name from home visit phrase (ke ghar)', () => {
    const res = parseBeneficiaryName('Pooja Kumari ke ghar visit kiya tha.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, 'Pooja Kumari');
  });

  await t.test('extracts name with Kannada suffix (avara manege)', () => {
    const res = parseBeneficiaryName('Sunita Devi avara manege visit madidevu.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, 'Sunita Devi');
  });

  await t.test('extracts name from standard English opening', () => {
    const res = parseBeneficiaryName('Visited Sunita Devi today for checkup.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, 'Sunita Devi');
  });

  await t.test('returns missing status when no beneficiary name is provided', () => {
    const res = parseBeneficiaryName('ANC visit kiya. BP 120/80 normal tha.');
    assert.equal(res.status, 'missing');
    assert.equal(res.value, null);
  });
});

test('2. Blood Pressure (BP) Parsing & Medical Validation', async (t) => {
  await t.test('parses standard slash format (120/80)', () => {
    const res = parseBloodPressure('BP was 120/80 mmHg.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, '120/80 mmHg');
    assert.equal(res.systolic, 120);
    assert.equal(res.diastolic, 80);
  });

  await t.test('parses spoken "by" separator (120 by 80)', () => {
    const res = parseBloodPressure('Unka BP 120 by 80 measure kiya.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, '120/80 mmHg');
  });

  await t.test('parses spoken "over" separator (130 over 85)', () => {
    const res = parseBloodPressure('Blood pressure 130 over 85 normal.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, '130/85 mmHg');
  });

  await t.test('parses Devanagari phonetic and Hindi separator (बीपी 120 बटा 80)', () => {
    const res = parseBloodPressure('बीपी 120 बटा 80 दर्ज किया गया।');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, '120/80 mmHg');
  });

  await t.test('flags incomplete single number as uncertain', () => {
    const res = parseBloodPressure('BP was 130 today.');
    assert.equal(res.status, 'uncertain');
    assert.match(res.value, /130\/\?/);
  });

  await t.test('flags medically implausible reading as uncertain', () => {
    const res = parseBloodPressure('BP was 260/170.');
    assert.equal(res.status, 'uncertain');
  });

  await t.test('returns missing when BP is not mentioned', () => {
    const res = parseBloodPressure('Visited Sunita Devi, weight 54 kg.');
    assert.equal(res.status, 'missing');
    assert.equal(res.value, null);
  });
});

test('3. Weight Parsing & Unit Normalization', async (t) => {
  await t.test('parses standard "kg" format', () => {
    const res = parseWeight('Maternal weight is 54 kg today.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, '54 kg');
    assert.equal(res.number, 54);
  });

  await t.test('parses decimal weights and "kilo"', () => {
    const res = parseWeight('Unka weight tha 54.5 kilo.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, '54.5 kg');
  });

  await t.test('parses Devanagari "किग्रा" unit', () => {
    const res = parseWeight('वजन 52 किग्रा दर्ज किया गया।');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, '52 kg');
  });

  await t.test('parses Kannada "ಕೆಜಿ" unit', () => {
    const res = parseWeight('ತೂಕ 53 ಕೆಜಿ ಇದೆ.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, '53 kg');
  });

  await t.test('returns missing when weight was not stated', () => {
    const res = parseWeight('Sunita Devi ANC 3rd checkup. BP 120/80.');
    assert.equal(res.status, 'missing');
    assert.equal(res.value, null);
  });
});

test('4. Visit Type Identification across Dialects', async (t) => {
  await t.test('identifies ANC with numeric and ordinal (ANC 3rd)', () => {
    const res = parseVisitType('Sunita Devi ka ANC 3rd visit complete kiya.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, 'ANC 3rd Checkup');
    assert.equal(res.category, 'ANC');
  });

  await t.test('identifies Devanagari ANC ordinal (एएनसी तीसरी जांच)', () => {
    const res = parseVisitType('आज एएनसी तीसरी जांच की गई।');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, 'ANC 3rd Checkup');
  });

  await t.test('identifies PNC newborn visit', () => {
    const res = parseVisitType('Pooja Kumari ke ghar PNC visit kiya, baby cord care check.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, 'PNC Visit');
    assert.equal(res.category, 'PNC');
  });

  await t.test('identifies child immunization', () => {
    const res = parseVisitType('Child vaccination and teekakaran done.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, 'Child Immunization');
  });

  await t.test('returns missing when visit type is omitted', () => {
    const res = parseVisitType('Sunita Devi BP 120/80 weight 54 kg.');
    assert.equal(res.status, 'missing');
    assert.equal(res.value, null);
  });
});

test('5. Follow-up Date Parsing & Normalization', async (t) => {
  await t.test('parses Day + Month (5th December)', () => {
    const res = parseFollowupDate('Agla checkup 5th December ko bola.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, '2026-12-05');
  });

  await t.test('parses Month + Day (December 5)', () => {
    const res = parseFollowupDate('Next visit scheduled for December 5th.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, '2026-12-05');
  });

  await t.test('parses Hindi month name (5 दिसंबर)', () => {
    const res = parseFollowupDate('अगली तारीख 5 दिसंबर तय की गई।');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, '2026-12-05');
  });

  await t.test('parses Kannada month name (5 ಡಿಸೆಂಬರ್)', () => {
    const res = parseFollowupDate('ಮುಂದಿನ ಭೇಟಿ 5 ಡಿಸೆಂಬರ್.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, '2026-12-05');
  });

  await t.test('parses ISO date (2026-12-05)', () => {
    const res = parseFollowupDate('Next visit date 2026-12-05 confirmed.');
    assert.equal(res.status, 'stated');
    assert.equal(res.value, '2026-12-05');
  });

  await t.test('returns missing when no follow-up date was stated', () => {
    const res = parseFollowupDate('Sunita Devi ANC visit done. BP 120/80.');
    assert.equal(res.status, 'missing');
    assert.equal(res.value, null);
  });
});

test('6. Services & Supplies Extraction', async (t) => {
  await t.test('extracts IFA tablets with count', () => {
    const res = parseServicesGiven('IFA ki 30 tablets di aur nutrition advice diya.');
    assert.equal(res.status, 'stated');
    assert.match(res.value, /IFA Tablets \(30 tablets\)/);
    assert.match(res.value, /Nutrition/);
  });

  await t.test('extracts Devanagari IFA and cord care', () => {
    const res = parseServicesGiven('आईएफए गोलियां दीं और गर्भनाल देखभाल की।');
    assert.equal(res.status, 'stated');
    assert.match(res.value, /IFA Tablets/);
    assert.match(res.value, /cord check/);
  });
});

test('7. Script & Token Harmonization', async (t) => {
  await t.test('harmonizes Devanagari acronyms into clinical identifiers', () => {
    const raw = 'सुनीता देवी का बीपी 120 बटा 80 था। एएनसी 3rd जांच में 30 आईएफए टैबलेट्स दीं।';
    const harmonized = harmonizeCodeSwitching(raw);
    assert.match(harmonized, /BP 120\/80/);
    assert.match(harmonized, /ANC 3rd/);
    assert.match(harmonized, /IFA/);
  });
});

test('8. Full Structured Visit Extraction Contract', async (t) => {
  await t.test('extracts complete Hinglish household visit with 100% precision', () => {
    const transcript =
      'Sunita Devi ka ANC 3rd checkup kiya. BP 120/80 normal tha. Weight 54 kg. IFA ki 30 tablets di aur next follow-up 5th December ko schedule kiya.';

    const result = extractStructuredVisitFromTranscript(transcript);

    assert.equal(result.is_demo_mode, true);
    assert.equal(result.fields.beneficiary_name.value, 'Sunita Devi');
    assert.equal(result.fields.beneficiary_name.status, 'stated');

    assert.equal(result.fields.visit_type.value, 'ANC 3rd Checkup');
    assert.equal(result.fields.visit_type.status, 'stated');

    assert.equal(result.fields.blood_pressure.value, '120/80 mmHg');
    assert.equal(result.fields.blood_pressure.status, 'stated');

    assert.equal(result.fields.maternal_weight.value, '54 kg');
    assert.equal(result.fields.maternal_weight.status, 'stated');

    assert.equal(result.fields.next_follow_up_date.value, '2026-12-05');
    assert.equal(result.fields.next_follow_up_date.status, 'stated');

    assert.match(result.fields.services_given.value, /IFA Tablets/);
    assert.equal(result.warnings.length, 0);
  });

  await t.test('honors zero-hallucination constraint when weight and date are omitted', () => {
    const transcript = 'Sunita Devi ka ANC visit kiya. BP 120 by 80 tha.';
    const result = extractStructuredVisitFromTranscript(transcript);

    // Stated fields
    assert.equal(result.fields.beneficiary_name.value, 'Sunita Devi');
    assert.equal(result.fields.blood_pressure.value, '120/80 mmHg');

    // Missing fields: MUST be null, status missing. NEVER hallucinated!
    assert.equal(result.fields.maternal_weight.value, null);
    assert.equal(result.fields.maternal_weight.status, 'missing');

    assert.equal(result.fields.next_follow_up_date.value, null);
    assert.equal(result.fields.next_follow_up_date.status, 'missing');
  });
});
