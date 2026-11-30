import test from 'node:test';
import assert from 'node:assert/strict';
import { extractVisit, normalizeExtractResponse } from './client.js';
import { remainingClarifications } from '../features/clarification/blockers.js';

test('canonical evidence keeps field sources separate from the response source', () => {
  const result = normalizeExtractResponse({
    mode: 'ai',
    extraction_source: 'groq',
    extracted_data: {
      transcript: 'Anita Rao, BP 118/78, weight 54 kg, iron tablets given, counselling provided.',
      beneficiary_name: 'Anita Rao',
      visit_date: '2026-11-28',
      observations: { systolic_bp: 118, diastolic_bp: 78, weight_kg: 54 },
      services: ['iron_tablets', 'counselling'],
    },
    field_evidence: {
      beneficiary_name: 'Anita Rao',
      'observations.systolic_bp': 'BP 118/78',
      'observations.diastolic_bp': 'BP 118/78',
      'observations.weight_kg': 'weight 54 kg',
      'services.iron_tablets': 'iron tablets given',
      'services.counselling': 'counselling provided',
    },
    field_sources: {
      beneficiary_name: 'groq',
      'observations.systolic_bp': 'deterministic',
      'observations.diastolic_bp': 'deterministic',
      'services.iron_tablets': 'deterministic',
      'services.counselling': 'groq',
    },
  });

  assert.equal(result.extraction_source, 'groq');
  assert.equal(result.fields.beneficiary_name.source, 'groq');
  assert.deepEqual(result.fields.blood_pressure.evidence_entries, [
    { quote: 'BP 118/78', source: 'deterministic' },
  ]);
  assert.deepEqual(result.fields.services_given.evidence_entries, [
    { quote: 'iron tablets given', source: 'deterministic' },
    { quote: 'counselling provided', source: 'groq' },
  ]);
  assert.equal(result.fields.maternal_weight.evidence, 'weight 54 kg');
  assert.equal(result.fields.maternal_weight.source, undefined);
  assert.equal(result.fields.visit_date.evidence, undefined);
  assert.equal(result.fields.visit_date.source, undefined);
  assert.equal(result.fields.beneficiary_name.confidence_score, undefined);
});

test('backend measurement blockers stay uncertain until valid worker corrections', () => {
  const result = normalizeExtractResponse({
    extracted_data: {
      transcript: 'Anita, BP 118/78 or 124/82, weight 54 or 55 kg.',
      beneficiary_name: 'Anita',
      observations: {},
      unresolved_fields: ['observations.blood_pressure', 'observations.weight_kg'],
    },
    field_status: { 'observations.systolic_bp': 'uncertain', 'observations.weight_kg': 'uncertain' },
    field_evidence: { 'observations.systolic_bp': 'BP 118/78' },
    clarification_questions: ['Please confirm blood pressure and weight.'],
  });

  assert.deepEqual(result.fields.blood_pressure, { value: null, status: 'uncertain' });
  assert.deepEqual(result.fields.maternal_weight, { value: null, status: 'uncertain' });
  const blockers = result.unresolved_fields;
  assert.deepEqual(remainingClarifications(blockers, {}), blockers);
  assert.deepEqual(remainingClarifications(blockers, { blood_pressure: '118/78 or 124/82', maternal_weight: '' }), blockers);
  assert.deepEqual(remainingClarifications(blockers, { blood_pressure: '118/78', maternal_weight: '54 or 55 kg' }), ['observations.weight_kg']);
  assert.deepEqual(remainingClarifications(blockers, { blood_pressure: '118/78', maternal_weight: '54 kg' }), []);
});

test('legacy conflict excerpts are displayed only when present in the source transcript', () => {
  const result = normalizeExtractResponse({
    extracted_data: { transcript: 'BP 118/78, actually BP 124/82.' },
    evidence: { blood_pressure: { conflicting_phrases: ['actually BP 124/82', 'invented quote'] } },
    missing_fields: ['observations.blood_pressure'],
  });
  assert.deepEqual(result.fields.blood_pressure.conflicting_phrases, ['actually BP 124/82']);
  assert.deepEqual(result.unresolved_fields, ['observations.blood_pressure']);
});

test('mock extraction does not invent evidence, conflicting phrases, or missing BP readings', async () => {
  const result = await extractVisit('Visited Anita Rao today.', 'en-IN');
  assert.ok(result.fields.beneficiary_name);
  for (const field of Object.values(result.fields)) {
    assert.equal(field.evidence, undefined);
    assert.equal(field.conflicting_phrases, undefined);
  }
  assert.equal(result.fields.blood_pressure.value, null);
});
