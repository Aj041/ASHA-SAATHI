import test from 'node:test';
import assert from 'node:assert/strict';
import { saveVisit, getFollowups, getBeneficiaryHistory } from './client.js';

test('Prompt 2.5: saveVisit creates confirmed visit, updates history, and registers follow-up in mock mode', async () => {
  const followUpDueDate = '2026-12-10';
  const visitPayload = {
    draft_id: 'draft_test_123',
    confirmed: true,
    create_beneficiary: false,
    visit: {
      beneficiary_id: 1, // Anita Rao
      beneficiary_name: 'Anita Rao',
      age: 26,
      category: 'pregnant',
      village: 'Sample Village',
      visit_date: '2026-11-28',
      language: 'en-IN',
      transcript: 'Visited Anita Rao for ANC 3rd visit. Blood pressure 120/80. Scheduled next visit on 10th December.',
      observations: {
        systolic_bp: 120,
        diastolic_bp: 80,
        weight_kg: 54.0,
      },
      services: ['counselling', 'ifa_tablets'],
      followups: [
        {
          due_date: followUpDueDate,
          reason: 'ANC 4th visit follow-up',
        },
      ],
    },
  };

  const result = await saveVisit(visitPayload);

  // Assert API contract shape
  assert.ok(result.visit, 'Response must contain visit');
  assert.equal(result.beneficiary_id, 1);
  assert.ok(Array.isArray(result.followups), 'Response must contain followups array');
  assert.equal(result.followups.length, 1);
  assert.equal(result.followups[0].due_date, followUpDueDate);

  // Verify follow-up appears in getFollowups()
  const followups = await getFollowups();
  const foundFollowup = followups.find((f) => f.due_date === followUpDueDate && f.beneficiary_id === 1);
  assert.ok(foundFollowup, 'Created follow-up should be returned by getFollowups()');
  assert.equal(foundFollowup.status, 'pending');

  // Verify visit appears in getBeneficiaryHistory(1)
  const history = await getBeneficiaryHistory(1);
  assert.ok(history.visits, 'History must contain visits');
  const foundVisit = history.visits.find((v) => v.id === result.visit.id);
  assert.ok(foundVisit, 'Saved visit must appear in beneficiary history');
  assert.equal(foundVisit.observations.systolic_bp, 120);
});

test('Prompt 2.5: saveVisit creates a new beneficiary profile when create_beneficiary is true', async () => {
  const newVisitPayload = {
    draft_id: 'draft_test_new_beneficiary',
    confirmed: true,
    create_beneficiary: true,
    visit: {
      beneficiary_name: 'Kavita Sharma',
      age: 22,
      category: 'pregnant',
      village: 'Rampur Village',
      visit_date: '2026-11-28',
      transcript: 'Visited Kavita Sharma. First ANC check.',
      observations: { systolic_bp: 110, diastolic_bp: 70, weight_kg: 48.0 },
      services: ['ifa_tablets'],
      followups: [{ due_date: '2026-12-15', reason: 'ANC 2nd follow-up' }],
    },
  };

  const result = await saveVisit(newVisitPayload);
  assert.ok(result.beneficiary_id > 4, 'Should assign a new integer beneficiary ID');

  const history = await getBeneficiaryHistory(result.beneficiary_id);
  assert.ok(history.beneficiary);
  assert.equal(history.beneficiary.name, 'Kavita Sharma');
  assert.equal(history.visits.length, 1);
});
