/**
 * Name Variant Search & Postposition Stripping Utility (Prompt 2.9)
 * 
 * Provides resilient beneficiary matching for Indian names across dialects and transliterations
 * without altering the backend API contract or adding third-party dependencies.
 */

/**
 * Trailing postpositions and grammatical suffixes commonly attached to names in spoken transcripts.
 * Ordered with multi-word expressions first so they match greedily.
 */
export const NAME_POSTPOSITIONS = [
  'ke ghar',
  'avara manege',
  'avara',
  'manege',
  'hathira',
  'ka',
  'ke',
  'ki',
  'ko',
  'se',
  'ji',
  'ge',
];

/**
 * Strips trailing postpositions from a raw spoken/extracted name for SEARCH QUERY purposes only.
 * The stored/displayed name in the form is never modified by this function.
 * 
 * @param {string} name - Raw extracted beneficiary name (e.g., "Pooja Kumari ke ghar")
 * @returns {string} Cleaned name for querying (e.g., "Pooja Kumari")
 */
export function stripTrailingPostpositions(name) {
  if (!name || typeof name !== 'string') return '';
  let cleaned = name.trim();

  let modified = true;
  while (modified) {
    modified = false;
    for (const post of NAME_POSTPOSITIONS) {
      // Matches the postposition at the end of string preceded by whitespace or boundary
      const regex = new RegExp(`(?:\\s+|^)${post}$`, 'i');
      if (regex.test(cleaned)) {
        cleaned = cleaned.replace(regex, '').trim();
        modified = true;
        break;
      }
    }
  }

  return cleaned;
}

/**
 * Normalizes common vowel and transliteration variations in Indian names
 * (e.g. Suneeta <-> Sunita, Pooja <-> Puja, Geeta <-> Gita)
 * 
 * @param {string} text - Input name string
 * @returns {string} Normalized string for phonetic comparison
 */
export function normalizeTransliteration(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/th/g, 't')
    .replace(/sh/g, 's')
    .trim();
}

/**
 * Searches beneficiaries with a tiered fallback:
 * 1. Clean trailing postpositions and search with the full name.
 * 2. If no matches, retry with the first name only.
 * 3. If still no matches, retry with transliteration variants (e.g., Suneeta -> Sunita).
 * 
 * Never auto-selects or merges. Returns matches and an advisory note for the worker.
 * 
 * @param {string} rawName - Raw extracted name
 * @param {Function} getBeneficiariesFn - API search function
 * @returns {Promise<{ matches: Array, note: string|null, queryUsed: string, fallbackUsed: boolean }>}
 */
export async function searchBeneficiariesWithFallback(rawName, getBeneficiariesFn) {
  if (!rawName || typeof rawName !== 'string' || !rawName.trim()) {
    return { matches: [], note: null, queryUsed: '', fallbackUsed: false };
  }

  // Step 1: Strip trailing postpositions for search query
  const cleanedName = stripTrailingPostpositions(rawName);

  // Step 2: Search with the full cleaned name
  let matches = [];
  try {
    const res = await getBeneficiariesFn(cleanedName);
    matches = Array.isArray(res) ? res : [];
  } catch (err) {
    throw err;
  }

  if (matches.length > 0) {
    const note = cleanedName.toLowerCase() !== rawName.trim().toLowerCase()
      ? `Searched as "${cleanedName}"`
      : null;
    return { matches, note, queryUsed: cleanedName, fallbackUsed: false };
  }

  // Step 3: Fallback - retry with first name only
  const words = cleanedName.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    const firstName = words[0];
    try {
      const firstNameRes = await getBeneficiariesFn(firstName);
      let firstNameMatches = Array.isArray(firstNameRes) ? firstNameRes : [];

      // If exact first name returns no matches, check transliteration variants (e.g. Suneeta -> Sunita)
      if (firstNameMatches.length === 0) {
        const normFirst = normalizeTransliteration(firstName);
        const allRecords = await getBeneficiariesFn('');
        if (Array.isArray(allRecords)) {
          firstNameMatches = allRecords.filter((b) => {
            const bFirst = (b.name || '').split(/\s+/)[0];
            return (
              normalizeTransliteration(bFirst) === normFirst ||
              normalizeTransliteration(b.name || '').includes(normFirst)
            );
          });
        }
      }

      if (firstNameMatches.length > 0) {
        return {
          matches: firstNameMatches,
          note: `Showing similar names for "${firstName}"`,
          queryUsed: firstName,
          fallbackUsed: true,
        };
      }
    } catch (err) {
      throw err;
    }
  }

  // Step 4: Single word transliteration check
  if (words.length === 1) {
    const normWord = normalizeTransliteration(words[0]);
    try {
      const allRecords = await getBeneficiariesFn('');
      if (Array.isArray(allRecords)) {
        const translitMatches = allRecords.filter((b) => {
          const bFirst = (b.name || '').split(/\s+/)[0];
          return (
            normalizeTransliteration(bFirst) === normWord ||
            normalizeTransliteration(b.name || '').includes(normWord)
          );
        });
        if (translitMatches.length > 0) {
          return {
            matches: translitMatches,
            note: `Showing similar names for "${words[0]}"`,
            queryUsed: words[0],
            fallbackUsed: true,
          };
        }
      }
    } catch {
      // Ignore fallback error
    }
  }

  return { matches: [], note: null, queryUsed: cleanedName, fallbackUsed: false };
}
