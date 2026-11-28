/**
 * Draft Storage Utility (Prompt 3.3)
 * Safe wrapper around sessionStorage for preserving visit drafts across reloads and failures.
 */

const DRAFT_KEY = 'asha_saathi_draft_visit';

/**
 * Safely saves a draft to sessionStorage with timestamp
 * @param {Object} draftData
 */
export function saveDraft(draftData) {
  if (typeof window === 'undefined') return false;
  try {
    const payload = {
      ...draftData,
      updatedAt: new Date().toISOString(),
    };
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
    return true;
  } catch (err) {
    console.warn('Failed to save draft to sessionStorage:', err);
    return false;
  }
}

/**
 * Safely retrieves the active draft from sessionStorage
 * @returns {Object|null}
 */
export function getDraft() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (err) {
    console.warn('Failed to read draft from sessionStorage:', err);
    return null;
  }
}

/**
 * Safely clears the active draft from sessionStorage
 */
export function clearDraft() {
  if (typeof window === 'undefined') return false;
  try {
    window.sessionStorage.removeItem(DRAFT_KEY);
    return true;
  } catch (err) {
    console.warn('Failed to clear draft from sessionStorage:', err);
    return false;
  }
}

/**
 * Checks whether an active draft exists and has non-empty content
 * @returns {boolean}
 */
export function hasActiveDraft() {
  const draft = getDraft();
  if (!draft) return false;
  const transcript = (draft.originalTranscript || draft.displayedTranscript || '').trim();
  const hasExtracted = draft.extractedData && Object.keys(draft.extractedData).length > 0;
  return Boolean(transcript || hasExtracted);
}
