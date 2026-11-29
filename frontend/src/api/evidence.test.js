import test from 'node:test';
import assert from 'node:assert/strict';
import { extractVisit } from './client.js';
import { PROPOSED_EXTRACT_RESPONSE } from './contract.js';

test('Prompt 5.1: extractVisit returns fields with additive evidence and rule/groq source', async () => {
  const result = await extractVisit('Visited Anita Rao today. BP was normal 118/78.', 'en-IN');

  assert.ok(result, 'Result should exist');
  assert.ok(result.fields, 'Result should contain fields');

  // Field with evidence
  const nameField = result.fields.beneficiary_name;
  assert.ok(nameField, 'Beneficiary name field should exist');
  assert.equal(nameField.value, 'Anita Rao');
  assert.equal(nameField.evidence, 'Anita Rao ka visit kiya');
  assert.equal(nameField.source, 'rule');
});

test('Prompt 5.1: PROPOSED_EXTRACT_RESPONSE contains one field with evidence, one with conflict, and one with none', () => {
  const fields = PROPOSED_EXTRACT_RESPONSE.fields;

  // 1. One field with evidence
  assert.ok(fields.beneficiary_name.evidence, 'beneficiary_name should have evidence phrase');

  // 2. One field with conflict
  assert.ok(
    Array.isArray(fields.blood_pressure.conflicting_phrases) && fields.blood_pressure.conflicting_phrases.length > 0,
    'blood_pressure should have conflicting_phrases'
  );
  assert.equal(fields.blood_pressure.status, 'uncertain');

  // 3. One field with none (tests additive fallback)
  assert.equal(fields.visit_date.evidence, undefined, 'visit_date should NOT have evidence (tests absent fallback)');
  assert.equal(fields.visit_date.value, '2026-11-28');
  assert.equal(fields.visit_date.status, 'stated');
});

test('Prompt 5.1: Zero confidence scores constraint — no field exposes a numeric confidence score', () => {
  const fields = PROPOSED_EXTRACT_RESPONSE.fields;
  Object.keys(fields).forEach((key) => {
    const field = fields[key];
    assert.equal(field.confidence, undefined, `Field ${key} must NOT contain confidence score`);
    assert.equal(field.confidence_score, undefined, `Field ${key} must NOT contain confidence_score`);
  });
});
