import test from 'node:test';
import assert from 'node:assert/strict';
import { getBeneficiaries } from './client.js';
import { MOCK_BENEFICIARIES } from './contract.js';
import {
  NAME_POSTPOSITIONS,
  stripTrailingPostpositions,
  normalizeTransliteration,
  searchBeneficiariesWithFallback,
} from '../config/nameMatching.js';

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

// -------------------------------------------------------------
// PROMPT 2.9: Name-Variant Search Fallback & Postposition Tests
// -------------------------------------------------------------

test('Prompt 2.9: NAME_POSTPOSITIONS config constant contains all required suffixes', () => {
  const required = ['ka', 'ke', 'ki', 'ko', 'ji', 'avara', 'manege', 'ge', 'ke ghar'];
  for (const req of required) {
    assert.ok(
      NAME_POSTPOSITIONS.includes(req),
      `NAME_POSTPOSITIONS must include "${req}"`
    );
  }
});

test('Prompt 2.9: stripTrailingPostpositions strips suffixes without modifying stored values', () => {
  assert.equal(stripTrailingPostpositions('Pooja Kumari ke ghar'), 'Pooja Kumari');
  assert.equal(stripTrailingPostpositions('Sunita Devi ji'), 'Sunita Devi');
  assert.equal(stripTrailingPostpositions('Anita Rao ka'), 'Anita Rao');
  assert.equal(stripTrailingPostpositions('Sunita Devi avara'), 'Sunita Devi');
  assert.equal(stripTrailingPostpositions('Pooja Kumari avara manege'), 'Pooja Kumari');
  assert.equal(stripTrailingPostpositions('Pooja Kumari'), 'Pooja Kumari');
});

test('Prompt 2.9 Acceptance Test: "Pooja Kumari ke ghar" searches as "Pooja Kumari" in mock mode', async () => {
  const result = await searchBeneficiariesWithFallback('Pooja Kumari ke ghar', getBeneficiaries);
  assert.ok(result.matches.length > 0, 'Must find matching record for Pooja Kumari');
  assert.equal(result.queryUsed, 'Pooja Kumari');
  assert.equal(result.matches[0].name, 'Pooja Kumari');
  assert.equal(result.matches[0].id, 2);
  assert.ok(result.note?.includes('Pooja Kumari'));
});

test('Prompt 2.9 Acceptance Test: searching "Suneeta Devi" returns Sunita Devi through first-name fallback', async () => {
  const result = await searchBeneficiariesWithFallback('Suneeta Devi', getBeneficiaries);
  assert.ok(result.matches.length > 0, 'Must find Sunita Devi through first-name fallback');
  assert.equal(result.matches[0].id, 4);
  assert.equal(result.matches[0].name, 'Sunita Devi');
  assert.equal(result.fallbackUsed, true, 'Fallback flag must be set to true');
  assert.ok(result.note?.includes('Showing similar names'));
});

test('Prompt 2.9: never auto-selects or merges records', async () => {
  const result = await searchBeneficiariesWithFallback('Sunita Devi', getBeneficiaries);
  // Returns raw array of matches; selection is strictly left to the worker
  assert.ok(Array.isArray(result.matches));
  assert.equal(result.matches.length, 1);
});
