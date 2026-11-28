/**
 * Briefing utilities (Prompt 2.7)
 * Helper functions to select and format authoritative server-side daily briefings.
 */

/**
 * Select the appropriate language variant of the server-side briefing.
 * Fallbacks strictly use server-provided text, never fabricating or rebuilding client-side text.
 * 
 * @param {Object} data - Briefing payload from GET /api/briefing
 * @param {string} langId - Language identifier (e.g., 'hi-IN', 'hi-en', 'kn-IN', 'kn-en', 'en-IN')
 * @returns {string} The authoritative briefing text
 */
export function selectBriefingText(data, langId) {
  if (!data) return '';
  if (langId === 'hi-IN' || langId === 'hi-en') {
    return data.briefing_text_hi || data.briefing_text || data.summary || '';
  }
  if (langId === 'kn-IN' || langId === 'kn-en') {
    return data.briefing_text_kn || data.briefing_text || data.summary || '';
  }
  return data.briefing_text || data.summary || '';
}
