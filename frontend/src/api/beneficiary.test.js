import test from 'node:test';
import assert from 'node:assert/strict';
import { getBeneficiaries } from './client.js';
import { MOCK_BENEFICIARIES } from './contract.js';

test('Prompt 2.4 Acceptance Test: Searching for "Sunita" in mock mode returns matches with village and last visit date', async () => {
  const matches = await getBeneficiaries('Sunita');
  assert.ok(Array.isArray(matches), 'Matches should be an array');
  assert.ok(matches.length > 0, 'Should find at least one match for Sunita');

  const sunita = matches.find((b) => b.name.includes('Sunita'));
  assert.ok(sunita, 'Match should contain Sunita');
  assert.equal(sunita.id, 4);
  assert.ok(sunita.village || sunita.village_or_ward, 'Should have village or village_or_ward');
  assert.ok(sunita.last_visit_date, 'Should have last_visit_date');
});

test('Searching for non-existent beneficiary returns empty list without error', async () => {
  const matches = await getBeneficiaries('NonExistentNameXYZ123');
  assert.ok(Array.isArray(matches));
  assert.equal(matches.length, 0);
});

test('getBeneficiaries without query returns all mock beneficiaries formatted with village and last_visit_date', async () => {
  const all = await getBeneficiaries();
  assert.ok(Array.isArray(all));
  assert.equal(all.length, MOCK_BENEFICIARIES.length);
  for (const b of all) {
    assert.ok(b.name);
    assert.ok(b.village_or_ward || b.village);
    assert.ok(b.last_visit_date);
  }
});
