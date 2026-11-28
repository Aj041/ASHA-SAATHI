import test from 'node:test';
import assert from 'node:assert/strict';
import { generateReadBackText, READ_BACK_FIELDS } from './readBack.js';

test('Read-back fields configuration constant contains all required fields', () => {
  assert.deepEqual(READ_BACK_FIELDS, [
    'beneficiary_name',
    'visit_date',
    'blood_pressure',
    'maternal_weight',
    'next_follow_up_date',
  ]);
});

test('generateReadBackText generates natural text in English', () => {
  const fields = {
    beneficiary_name: { value: 'Sunita Devi', status: 'stated' },
    visit_date: { value: '2026-11-28', status: 'stated' },
    blood_pressure: { value: '120/80', status: 'stated' },
    maternal_weight: { value: '54', status: 'stated' },
    next_follow_up_date: { value: '2026-12-05', status: 'stated' },
  };

  const text = generateReadBackText(fields, 'en-IN');
  assert.ok(text.includes('Sunita Devi'));
  assert.ok(text.includes('120/80'));
  assert.ok(text.includes('54 kg'));
  assert.ok(text.includes('2026-12-05'));
});

test('generateReadBackText never reads missing value as zero', () => {
  const fields = {
    beneficiary_name: { value: 'Pooja Kumari', status: 'stated' },
    visit_date: { value: '2026-11-28', status: 'stated' },
    blood_pressure: { value: null, status: 'missing' },
    maternal_weight: { value: null, status: 'missing' },
    next_follow_up_date: { value: null, status: 'missing' },
  };

  const text = generateReadBackText(fields, 'en-IN');
  assert.ok(text.includes('Pooja Kumari'));
  assert.ok(!text.toLowerCase().includes('zero'));
  assert.ok(!text.includes('0 kg'));
  assert.ok(!text.includes('0/0'));
  assert.ok(!text.includes('blood pressure'));
  assert.ok(!text.includes('weight'));
});

test('generateReadBackText generates natural text in Hindi', () => {
  const fields = {
    beneficiary_name: { value: 'सुनीता देवी', status: 'stated' },
    visit_date: { value: '2026-11-28', status: 'stated' },
    blood_pressure: { value: '120/80', status: 'stated' },
    maternal_weight: { value: null, status: 'missing' },
    next_follow_up_date: { value: '2026-12-05', status: 'stated' },
  };

  const text = generateReadBackText(fields, 'hi-IN');
  assert.ok(text.includes('सुनीता देवी'));
  assert.ok(text.includes('रक्तचाप 120/80'));
  assert.ok(!text.includes('वजन'));
  assert.ok(!text.includes('शून्य'));
});
