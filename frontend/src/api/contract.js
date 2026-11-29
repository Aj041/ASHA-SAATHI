/**
 * src/api/contract.js
 * Single source of truth for backend API response shapes and contracts.
 * Synced with Person 2's backend/API_CONTRACT.md, backend/CONTRACT_ALIGNMENT.md, and openapi.json.
 *
 * All fields use snake_case.
 * Status values: 'stated' | 'uncertain' | 'missing'
 */

// Authoritative extract response matching Person 2's backend implementation with draft safeguard
export const PROPOSED_EXTRACT_RESPONSE = {
  draft_id: 'draft_demo_77701',
  mode: 'demo',
  is_demo_mode: true,
  extracted_data: {
    beneficiary_name: 'Anita Rao',
    age: 26,
    category: 'pregnant',
    village: 'Sample Village',
    visit_date: '2026-11-28',
    observations: {
      systolic_bp: 118,
      diastolic_bp: 78,
      weight_kg: 54.0,
      temperature_celsius: null,
      pregnancy_month: 7,
      pregnancy_weeks: null,
    },
    services: ['counselling', 'ifa_tablets'],
    followups: [
      {
        due_date: '2026-12-05',
        reason: 'ANC 3rd Checkup: BP monitoring & IFA distribution',
      },
    ],
    unresolved_fields: [],
  },
  field_status: {
    beneficiary_name: 'stated',
    age: 'stated',
    category: 'stated',
    village: 'stated',
    visit_date: 'stated',
    'observations.systolic_bp': 'stated',
    'observations.diastolic_bp': 'stated',
    'observations.weight_kg': 'stated',
    'observations.temperature_celsius': 'missing',
    'observations.vaccination_status': 'missing',
    services: 'stated',
    followups: 'stated',
  },
  field_statuses: {
    beneficiary_name: 'stated',
    visit_type: 'stated',
    visit_date: 'stated',
    blood_pressure: 'stated',
    maternal_weight: 'stated',
    services_given: 'stated',
    next_follow_up_date: 'stated',
  },
  missing_fields: [],
  clarification_questions: [],
  needs_clarification: false,
  confirmation_text:
    'Beneficiary: Anita Rao. Category: pregnant. Age: 26. Blood pressure: 118/78. Weight: 54.0 kg. Next follow-up: 2026-12-05. Please review and confirm; this has not been saved.',
  // Normalized view for frontend UI components (Prompt 5.1: additive evidence & conflict schema)
  fields: {
    beneficiary_name: {
      value: 'Anita Rao',
      status: 'stated',
      evidence: 'Anita Rao ka visit kiya',
      source: 'rule',
    },
    visit_type: {
      value: 'ANC (Pregnant)',
      status: 'stated',
      evidence: 'ANC 3rd visit',
      source: 'rule',
    },
    visit_date: {
      value: '2026-11-28',
      status: 'stated',
      // Prompt 5.1: One field with none (tests additive fallback when evidence is absent)
    },
    blood_pressure: {
      value: '118/78',
      status: 'uncertain',
      evidence: 'BP 118/78 normal tha',
      // Prompt 5.1: One field with a conflict
      conflicting_phrases: ['actually BP 124/82'],
      source: 'rule',
    },
    maternal_weight: {
      value: '54.0 kg',
      status: 'stated',
      evidence: 'wazan 54 kg tha',
      source: 'rule',
    },
    services_given: {
      value: 'counselling, ifa_tablets',
      status: 'stated',
      evidence: 'IFA tablets diya aur counselling ki',
      source: 'rule',
    },
    next_follow_up_date: {
      value: '2026-12-05',
      status: 'stated',
      evidence: 'agli bhent 5th December ko schedule kiya',
      source: 'rule',
    },
  },
  warnings: [],
};

export const MOCK_BRIEFING = {
  date: '2026-11-28',
  due_today_count: 2,
  overdue_count: 0,
  pending_count: 2,
  mode: 'demo',
  is_demo_mode: true,
  summary:
    'Namaste Rekha ji. You have 2 follow-ups scheduled for today in Rampur Ward 4. First, Anita Rao for ANC 3rd visit BP check and IFA distribution. Second, Pooja Kumari for PNC infant weight check.',
  briefing_text:
    'Namaste Rekha ji. You have 2 follow-ups scheduled for today in Rampur Ward 4. First, Anita Rao for ANC 3rd visit BP check and IFA distribution. Second, Pooja Kumari for PNC infant weight check.',
  briefing_text_hi:
    'नमस्ते रेखा जी। आपके आज रामपुर वार्ड 4 में 2 फॉलो-अप हैं। पहला, अनीता राव का एएनसी रक्तचाप जांच और आईएफए वितरण। दूसरा, पूजा कुमारी के शिशु का वजन जांच।',
  briefing_text_kn:
    'ನಮಸ್ಕಾರ ರೇಖಾ ಅವರೇ. ನಿಮಗೆ ಇಂದು ರಾಂಪುರ ವಾರ್ಡ್ 4 ರಲ್ಲಿ 2 ಫಾಲೋ-ಅಪ್‌ಗಳಿವೆ. ಮೊದಲನೆಯದಾಗಿ ಅನಿತಾ ರಾವ್ ಅವರ ಎಎನ್‌ಸಿ ರಕ್ತದೊತ್ತಡ ತಪಾಸಣೆ. ಎರಡನೆಯದಾಗಿ ಪೂಜಾ ಕುಮಾರಿ ಅವರ ಮಗುವಿನ ತೂಕ ತಪಾಸಣೆ.',
};

export const MOCK_BENEFICIARIES = [
  {
    id: 1,
    name: 'Anita Rao',
    age: 26,
    category: 'pregnant',
    village: 'Sample Village',
    village_or_ward: 'Sample Village, Ward 4',
    created_at: '2026-11-28T10:00:00',
    contact_phone: '+91 98765 11101',
    last_visit_date: '2026-11-20',
  },
  {
    id: 2,
    name: 'Pooja Kumari',
    age: 21,
    category: 'postpartum',
    village: 'Rampur Village',
    village_or_ward: 'Rampur Village, Ward 2',
    created_at: '2026-11-20T10:00:00',
    contact_phone: '+91 98765 11102',
    last_visit_date: '2026-11-18',
  },
  {
    id: 3,
    name: 'Anjali Sharma',
    age: 28,
    category: 'child',
    village: 'Rampur Village',
    village_or_ward: 'Rampur Village, Ward 3',
    created_at: '2026-11-10T10:00:00',
    contact_phone: '+91 98765 11103',
    last_visit_date: '2026-11-10',
  },
  {
    id: 4,
    name: 'Sunita Devi',
    age: 24,
    category: 'pregnant',
    village: 'Rampur Village',
    village_or_ward: 'Rampur Village, Ward 4',
    created_at: '2026-11-05T10:00:00',
    contact_phone: '+91 98765 11104',
    last_visit_date: '2026-11-15',
  },
];

export const MOCK_FOLLOWUPS = [
  {
    id: 1,
    visit_id: 7,
    beneficiary_id: 1,
    beneficiary_name: 'Anita Rao',
    reason: 'ANC 3rd Checkup: BP monitoring & IFA distribution',
    due_date: '2026-11-28',
    status: 'pending',
    created_at: '2026-11-28T10:00:00',
  },
  {
    id: 2,
    visit_id: 8,
    beneficiary_id: 2,
    beneficiary_name: 'Pooja Kumari',
    reason: 'PNC home check: Infant weight & cord care review',
    due_date: '2026-11-28',
    status: 'pending',
    created_at: '2026-11-20T10:00:00',
  },
  {
    id: 3,
    visit_id: 9,
    beneficiary_id: 3,
    beneficiary_name: 'Anjali Sharma',
    reason: 'MR 1st dose & Vitamin A supplementation reminder',
    due_date: '2026-12-02',
    status: 'pending',
    created_at: '2026-11-10T10:00:00',
  },
];

export const MOCK_BENEFICIARY_HISTORY = {
  4: {
    beneficiary: MOCK_BENEFICIARIES[3],
    visits: [
      {
        id: 10,
        beneficiary_id: 4,
        visit_date: '2026-11-15',
        transcript: 'Visited Sunita Devi for ANC routine checkup.',
        language: 'en-IN',
        observations: {
          systolic_bp: 120,
          diastolic_bp: 80,
          weight_kg: 52.0,
        },
        services: ['counselling', 'ifa_tablets'],
        notes: null,
        confirmed: true,
        created_at: '2026-11-15T11:00:00',
        followups: [],
      },
    ],
  },
  1: {
    beneficiary: MOCK_BENEFICIARIES[0],
    visits: [
      {
        id: 7,
        beneficiary_id: 1,
        visit_date: '2026-11-28',
        transcript:
          'Visited Anita Rao today. Blood pressure was normal 118/78. Gave IFA tablets and scheduled next visit on 5th December.',
        language: 'en-IN',
        observations: {
          systolic_bp: 118,
          diastolic_bp: 78,
          weight_kg: 54.0,
        },
        services: ['counselling', 'ifa_tablets'],
        notes: null,
        confirmed: true,
        created_at: '2026-11-28T10:30:00',
        followups: [MOCK_FOLLOWUPS[0]],
      },
    ],
  },
  'BEN-101': {
    beneficiary: MOCK_BENEFICIARIES[0],
    visits: [
      {
        id: 7,
        beneficiary_id: 1,
        visit_date: '2026-11-28',
        transcript:
          'Visited Anita Rao today. Blood pressure was normal 118/78. Gave IFA tablets and scheduled next visit on 5th December.',
        language: 'en-IN',
        observations: {
          systolic_bp: 118,
          diastolic_bp: 78,
          weight_kg: 54.0,
        },
        services: ['counselling', 'ifa_tablets'],
        notes: null,
        confirmed: true,
        created_at: '2026-11-28T10:30:00',
        followups: [MOCK_FOLLOWUPS[0]],
      },
    ],
  },
};

export const MOCK_HEALTH = {
  status: 'healthy',
  service: 'ASHA Saathi Backend',
  database: 'connected',
  version: '0.1.0',
};
