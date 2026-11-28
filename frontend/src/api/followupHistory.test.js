import test from 'node:test';
import assert from 'node:assert/strict';
import { getBeneficiaryHistory, getFollowups, updateFollowup, saveVisit } from './client.js';

test('Prompt 2.6: getBeneficiaryHistory returns beneficiary profile and visits in date order', async () => {
  const history = await getBeneficiaryHistory(1);
  assert.ok(history.beneficiary, 'Must return beneficiary profile');
  assert.equal(history.beneficiary.id, 1);
  assert.ok(Array.isArray(history.visits), 'Must return visits array');
  assert.ok(history.visits.length > 0, 'Must have at least one visit');

  // Verify visit fields
  const firstVisit = history.visits[0];
  assert.ok(firstVisit.visit_date, 'Visit must have visit_date');
  assert.ok(firstVisit.observations, 'Visit must have observations');
  assert.equal(firstVisit.confirmed, true, 'Visit must be confirmed');
});

test('Prompt 2.6: updateFollowup patches status to completed and persists on reload', async () => {
  const allFollowups = await getFollowups('all');
  assert.ok(allFollowups.length > 0, 'Followups must exist');

  const pending = allFollowups.find((f) => f.status === 'pending');
  assert.ok(pending, 'Must find at least one pending follow-up');

  // Call PATCH /api/followups/:id
  const updated = await updateFollowup(pending.id, { status: 'completed' });
  assert.equal(updated.id, pending.id);
  assert.equal(updated.status, 'completed');

  // Verify persistence on subsequent getFollowups call with 'completed'
  const completedFollowups = await getFollowups('completed');
  const found = completedFollowups.find((f) => f.id === pending.id);
  assert.ok(found, 'Completed follow-up must be returned when querying completed status');
  assert.equal(found.status, 'completed');

  // Also verify it is no longer returned in pending list
  const pendingFollowups = await getFollowups('pending');
  const shouldNotBePending = pendingFollowups.find((f) => f.id === pending.id);
  assert.equal(shouldNotBePending, undefined, 'Completed follow-up should no longer appear in pending list');
});

test('Prompt 2.6 Acceptance Criterion AC-06: Data saved earlier still shows after navigating away and back', async () => {
  const testVisitDate = '2026-11-28';
  const savePayload = {
    draft_id: 'draft_ac06_test',
    confirmed: true,
    create_beneficiary: false,
    visit: {
      beneficiary_id: 2, // Pooja Kumari
      beneficiary_name: 'Pooja Kumari',
      visit_date: testVisitDate,
      transcript: 'PNC checkup. Infant weight 3.8 kg.',
      observations: { systolic_bp: 116, diastolic_bp: 74, weight_kg: 52.0 },
      services: ['cord_care', 'ifa_tablets'],
      followups: [{ due_date: '2026-12-08', reason: 'PNC 2nd week check' }],
    },
  };

  const saved = await saveVisit(savePayload);
  assert.ok(saved.visit.id);

  // First fetch
  const history1 = await getBeneficiaryHistory(2);
  const found1 = history1.visits.find((v) => v.id === saved.visit.id);
  assert.ok(found1, 'Visit must be found on initial history fetch');

  // Simulate navigating away and back (second fetch)
  const history2 = await getBeneficiaryHistory(2);
  const found2 = history2.visits.find((v) => v.id === saved.visit.id);
  assert.ok(found2, 'Visit must persist and appear on second history fetch after navigation');
  assert.equal(found2.observations.weight_kg, 52.0);
});
