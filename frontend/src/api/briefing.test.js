import test from 'node:test';
import assert from 'node:assert/strict';
import { getBriefing } from './client.js';
import { selectBriefingText } from '../utils/briefing.js';

test('Prompt 2.7: getBriefing returns authoritative server-side briefing text with language variants', async () => {
  const briefing = await getBriefing();
  assert.ok(briefing, 'Briefing data must exist');
  assert.ok(briefing.summary || briefing.briefing_text, 'Must provide summary or briefing_text');
  assert.ok(briefing.briefing_text_hi, 'Must provide Hindi translation variant');
  assert.ok(briefing.briefing_text_kn, 'Must provide Kannada translation variant');

  // Verify content mentions follow-ups without client-side fabrication
  assert.ok(briefing.briefing_text.includes('Namaste'));
  assert.ok(briefing.briefing_text_hi.includes('नमस्ते'));
  assert.ok(briefing.briefing_text_kn.includes('ನಮಸ್ಕಾರ'));
});

test('Prompt 2.7 Language Matching Logic: selects language-specific text accurately', async () => {
  const briefing = await getBriefing();

  // Hindi and Hinglish
  assert.equal(selectBriefingText(briefing, 'hi-IN'), briefing.briefing_text_hi);
  assert.equal(selectBriefingText(briefing, 'hi-en'), briefing.briefing_text_hi);

  // Kannada and Kanglish
  assert.equal(selectBriefingText(briefing, 'kn-IN'), briefing.briefing_text_kn);
  assert.equal(selectBriefingText(briefing, 'kn-en'), briefing.briefing_text_kn);

  // English fallback
  assert.equal(selectBriefingText(briefing, 'en-IN'), briefing.briefing_text);
});

test('Prompt 2.7 Acceptance Test: DO NOT rebuild briefing text on the client when backend fails', async () => {
  // Simulate backend failure / stopped backend
  const failedBriefing = null;
  const result = selectBriefingText(failedBriefing, 'hi-IN');

  // Must return empty string; must NOT synthesize or fabricate follow-up counts
  assert.equal(result, '');
  assert.ok(!result.includes('फॉलो-अप'));
});
