/**
 * src/api/contract.js
 * Single source of truth for backend API response shapes and contracts.
 * Person 2 owns the backend schemas. All shared contracts are defined here.
 *
 * All fields use snake_case.
 * Status values: 'stated' | 'uncertain' | 'missing'
 */

// PROPOSED Contract Shapes (Agreed with Person 2)

export const PROPOSED_EXTRACT_RESPONSE = {
  is_demo_mode: true,
  fields: {
    beneficiary_name: { value: 'Sunita Devi', status: 'stated' },
    visit_type: { value: 'ANC', status: 'stated' },
    visit_date: { value: '2026-11-28', status: 'stated' },
    blood_pressure: { value: '120/80', status: 'stated' },
    maternal_weight: { value: null, status: 'missing' },
    services_given: { value: 'IFA tablets, Nutrition counselling', status: 'stated' },
    next_follow_up_date: { value: '2026-12-05', status: 'stated' },
  },
  warnings: [],
};

export const MOCK_BENEFICIARIES = [
  {
    id: 'BEN-101',
    name: 'Sunita Devi',
    age: 24,
    village_or_ward: 'Rampur Village, Ward 4',
    category: 'ANC (Pregnant)',
    last_visit_date: '2026-11-28',
    contact_phone: '+91 98765 11101',
  },
  {
    id: 'BEN-102',
    name: 'Pooja Kumari',
    age: 21,
    village_or_ward: 'Rampur Village, Ward 2',
    category: 'PNC (Newborn 14 days)',
    last_visit_date: '2026-11-20',
    contact_phone: '+91 98765 11102',
  },
  {
    id: 'BEN-103',
    name: 'Anjali Sharma',
    age: 28,
    village_or_ward: 'Rampur Village, Ward 3',
    category: 'Child Immunization (9 months)',
    last_visit_date: '2026-11-10',
    contact_phone: '+91 98765 11103',
  },
];

export const MOCK_FOLLOWUPS = [
  {
    id: 'TASK-201',
    beneficiary_id: 'BEN-101',
    beneficiary_name: 'Sunita Devi',
    reason: 'ANC 3rd Checkup: BP monitoring & IFA distribution',
    due_date: '2026-11-28',
    status: 'pending', // 'pending' | 'completed'
    linked_visit_id: 'VIS-301',
    priority: 'high',
  },
  {
    id: 'TASK-202',
    beneficiary_id: 'BEN-102',
    beneficiary_name: 'Pooja Kumari',
    reason: 'PNC home check: Infant weight & cord care review',
    due_date: '2026-11-28',
    status: 'pending',
    linked_visit_id: 'VIS-302',
    priority: 'normal',
  },
  {
    id: 'TASK-203',
    beneficiary_id: 'BEN-103',
    beneficiary_name: 'Anjali Sharma',
    reason: 'MR 1st dose & Vitamin A supplementation reminder',
    due_date: '2026-12-02',
    status: 'pending',
    linked_visit_id: 'VIS-303',
    priority: 'normal',
  },
];

export const MOCK_BENEFICIARY_HISTORY = {
  'BEN-101': {
    beneficiary: MOCK_BENEFICIARIES[0],
    visits: [
      {
        id: 'VIS-301',
        beneficiary_id: 'BEN-101',
        visit_date: '2026-11-28',
        visit_type: 'ANC 3rd Checkup',
        transcript: 'Visited Sunita Devi today. Blood pressure was normal 120/80. Gave IFA tablets and scheduled next visit on 5th December.',
        confirmed_fields: {
          beneficiary_name: 'Sunita Devi',
          visit_type: 'ANC',
          blood_pressure: '120/80',
          next_follow_up_date: '2026-12-05',
          services_given: 'IFA tablets distribution',
        },
        confirmation_status: 'confirmed',
        created_at: '2026-11-28T10:30:00Z',
      },
      {
        id: 'VIS-290',
        beneficiary_id: 'BEN-101',
        visit_date: '2026-10-15',
        visit_type: 'ANC 2nd Checkup',
        transcript: 'Sunita Devi ANC 2nd visit. Weight 52kg. Nutrition counselled.',
        confirmed_fields: {
          beneficiary_name: 'Sunita Devi',
          visit_type: 'ANC',
          maternal_weight: '52kg',
          next_follow_up_date: '2026-11-28',
        },
        confirmation_status: 'confirmed',
        created_at: '2026-10-15T11:15:00Z',
      },
    ],
  },
};
