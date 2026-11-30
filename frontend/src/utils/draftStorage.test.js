import test from 'node:test';
import assert from 'node:assert/strict';
import { TRANSLATIONS } from '../config/translations.js';
import {
  saveDraft,
  getDraft,
  clearDraft,
  hasActiveDraft,
} from './draftStorage.js';

// Setup mock window.sessionStorage for Node environment
if (typeof window === 'undefined') {
  const storage = new Map();
  globalThis.window = {
    sessionStorage: {
      getItem: (key) => storage.get(key) || null,
      setItem: (key, val) => storage.set(key, String(val)),
      removeItem: (key) => storage.delete(key),
      clear: () => storage.clear(),
    },
  };
}

test('Prompt 3.3: saveDraft saves draft with updatedAt timestamp and getDraft retrieves it', () => {
  clearDraft();
  const sample = {
    originalTranscript: 'Sunita Devi ka checkup kiya. BP 120/80.',
    language: 'hi-IN',
    draftId: 'draft_test_123',
    editedValues: { blood_pressure: '120/80' },
  };

  const saved = saveDraft(sample);
  assert.equal(saved, true);

  const retrieved = getDraft();
  assert.ok(retrieved);
  assert.equal(retrieved.originalTranscript, sample.originalTranscript);
  assert.equal(retrieved.draftId, 'draft_test_123');
  assert.ok(retrieved.updatedAt);
});

test('Prompt 3.3: hasActiveDraft detects active drafts and returns false when empty or cleared', () => {
  clearDraft();
  assert.equal(hasActiveDraft(), false);

  saveDraft({ originalTranscript: 'Pooja Kumari visit note' });
  assert.equal(hasActiveDraft(), true);

  clearDraft();
  assert.equal(hasActiveDraft(), false);
  assert.equal(getDraft(), null);
});

test('Clearing a browser draft removes its session storage entry', () => {
  saveDraft({
    originalTranscript: 'Temporary visit to be deleted',
    extractedData: { beneficiary_name: 'Test' },
  });
  assert.equal(hasActiveDraft(), true);

  const cleared = clearDraft();
  assert.equal(cleared, true);
  assert.equal(getDraft(), null);
  assert.equal(hasActiveDraft(), false);
});

test('all supported translations describe browser storage and server extraction separately', () => {
  const terms = {
    'en-IN': { session: /browser session/i, transcript: /transcript/i, cleanup: /later extraction/i },
    'hi-IN': { session: /ब्राउज़र.*सत्र/, transcript: /प्रतिलिपि/, cleanup: /बाद में/ },
    'kn-IN': { session: /ಬ್ರೌಸರ್.*ಸೆಷನ್/, transcript: /ಪ್ರತಿ/, cleanup: /ನಂತರದ/ },
  };
  for (const [locale, patterns] of Object.entries(terms)) {
    const messages = TRANSLATIONS[locale];
    assert.match(messages.draft_browser_storage, patterns.session, locale);
    assert.match(messages.draft_server_storage, /SQLite/, locale);
    assert.match(messages.draft_server_storage, patterns.transcript, locale);
    assert.match(messages.draft_server_storage, patterns.cleanup, locale);
    assert.match(messages.clear_browser_draft_confirm, patterns.session, locale);
  }
});
