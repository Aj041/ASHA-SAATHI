/**
 * src/api/client.js
 * API Client supporting Mock Mode and Real Mode.
 * Controlled by VITE_USE_MOCKS=true in environment.
 *
 * Rules:
 * - Real mode calls VITE_API_BASE_URL without trailing slashes.
 * - All JSON in snake_case.
 * - Typed errors with user-facing messages.
 * - Never returns fake data when real mode is active and network fails.
 */

import {
  MOCK_HEALTH,
  MOCK_BRIEFING,
  MOCK_BENEFICIARIES,
  MOCK_FOLLOWUPS,
  MOCK_BENEFICIARY_HISTORY,
} from './contract.js';
import { extractStructuredVisitFromTranscript } from '../utils/codeSwitchParser.js';

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : (typeof process !== 'undefined' ? process.env : {});
const isProd = typeof import.meta !== 'undefined' && import.meta.env ? Boolean(import.meta.env.PROD) : false;
const defaultBaseUrl = isProd ? '' : 'http://localhost:8000';
const BASE_URL = (env.VITE_API_BASE_URL !== undefined ? env.VITE_API_BASE_URL : defaultBaseUrl).replace(/\/+$/, '');
const USE_MOCKS = env.VITE_USE_MOCKS === 'false' || env.VITE_USE_MOCK_API === 'false' ? false : true;

// In-memory mock storage for stateful mock updates during a session
let mockFollowups = [...MOCK_FOLLOWUPS];
let mockVisits = [...(MOCK_BENEFICIARY_HISTORY['BEN-101']?.visits || [])];

/**
 * Draft Safeguard Error Code Mappings (Person 2 Confirmation Safeguard)
 */
export const DRAFT_ERROR_MESSAGES = {
  unknown_draft: 'Extraction draft session not found. Please re-extract the visit.',
  draft_expired: 'Draft session expired (30 min limit). Please tap Re-extract to generate a fresh draft.',
  draft_consumed: 'This visit draft has already been saved and cannot be submitted again.',
  transcript_mismatch: 'Original transcript mismatch detected. Please re-extract with current transcript.',
  unresolved_clarification: 'There are unresolved clarification items. Please review and correct the required fields.',
  invalid_correction: 'One or more corrected values are invalid. Please verify all fields.',
  draft_required: 'Server requires a validated extraction draft ID to save.',
};

/**
 * Custom Error class for clear UI display
 */
export class ApiError extends Error {
  constructor(message, status = 0, isNetworkError = false, errorCode = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
    this.errorCode = errorCode;
  }
}

/**
 * Generic fetch wrapper for real backend
 */
async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...options.headers,
      },
    });

    if (!res.ok) {
      let errorMsg = `Server error (${res.status})`;
      let errorCode = null;
      try {
        const errorJson = await res.json();
        if (typeof errorJson.detail === 'string') {
          errorCode = errorJson.detail;
          errorMsg = errorJson.detail;
        } else if (errorJson.detail?.code) {
          errorCode = errorJson.detail.code;
          errorMsg = errorJson.detail.message || errorJson.detail.code;
        } else if (errorJson.detail?.error) {
          errorCode = errorJson.detail.error;
          errorMsg = errorJson.detail.message || errorJson.detail.error;
        } else if (errorJson.error_code) {
          errorCode = errorJson.error_code;
          errorMsg = errorJson.message || errorJson.error_code;
        } else if (errorJson.detail) {
          errorMsg = JSON.stringify(errorJson.detail);
        } else if (errorJson.message) {
          errorMsg = errorJson.message;
        }

        if (errorCode && DRAFT_ERROR_MESSAGES[errorCode]) {
          errorMsg = DRAFT_ERROR_MESSAGES[errorCode];
        }
      } catch {
        // Response was not JSON
      }
      throw new ApiError(errorMsg, res.status, false, errorCode);
    }

    return await res.json();
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    // Genuine network failure (backend down, CORS, offline)
    throw new ApiError(
      `Service unavailable. Visit is not saved. Offline mode is not available. Please verify backend connection at ${BASE_URL}.`,
      0,
      true
    );
  }
}

/**
 * Normalize extraction response to support both:
 * 1. Person 2's canonical shape: { extracted_data: { observations, services, followups }, field_status: {...}, confirmation_text, ... }
 * 2. Flat shape: { extracted_data: { blood_pressure, maternal_weight, ... }, field_statuses: {...} }
 * 3. Nested shape: { fields: { key: { value, status } } }
 */
function normalizeExtractResponse(res) {
  if (!res) return null;

  const isDemo = res.is_demo_mode !== undefined ? res.is_demo_mode : res.mode === 'demo';

  // If already in nested fields format
  if (res.fields) {
    return {
      ...res,
      is_demo_mode: isDemo,
    };
  }

  const data = res.extracted_data || {};
  const statuses = res.field_status || res.field_statuses || {};

  // Build unified fields view model
  const fields = {};

  // Prompt 5.1: Additive helpers to parse optional evidence and conflicting phrases
  const getEvidence = (key, canonicalKeys = []) => {
    const keys = [key, ...canonicalKeys];
    for (const k of keys) {
      if (res.evidence?.[k]?.phrase) return res.evidence[k].phrase;
      if (typeof res.evidence?.[k] === 'string') return res.evidence[k];
      if (data.evidence?.[k]?.phrase) return data.evidence[k].phrase;
      if (typeof data.evidence?.[k] === 'string') return data.evidence[k];
    }
    return null;
  };

  const getSource = (key, canonicalKeys = []) => {
    const keys = [key, ...canonicalKeys];
    for (const k of keys) {
      if (res.evidence?.[k]?.source) return res.evidence[k].source;
      if (data.evidence?.[k]?.source) return data.evidence[k].source;
    }
    return res.mode === 'ai' ? 'groq' : 'rule';
  };

  const getConflicts = (key, canonicalKeys = []) => {
    const keys = [key, ...canonicalKeys];
    for (const k of keys) {
      if (Array.isArray(res.evidence?.[k]?.conflicting_phrases)) return res.evidence[k].conflicting_phrases;
      if (Array.isArray(res.conflicting_phrases?.[k])) return res.conflicting_phrases[k];
      if (Array.isArray(res.conflicts?.[k])) return res.conflicts[k];
      if (Array.isArray(data.conflicting_phrases?.[k])) return data.conflicting_phrases[k];
      if (Array.isArray(data.conflicts?.[k])) return data.conflicts[k];
    }
    return [];
  };

  const attachEvidence = (target, key, canonicalKeys = []) => {
    const ev = getEvidence(key, canonicalKeys);
    const conf = getConflicts(key, canonicalKeys);
    if (ev) {
      target.evidence = ev;
      target.source = getSource(key, canonicalKeys);
    }
    if (conf && conf.length > 0) {
      target.conflicting_phrases = conf;
    }
    return target;
  };

  // 1. Beneficiary Name
  fields.beneficiary_name = attachEvidence({
    value: data.beneficiary_name ?? null,
    status: statuses['beneficiary_name'] || (data.beneficiary_name ? 'stated' : 'missing'),
  }, 'beneficiary_name');

  // 2. Beneficiary Category & Visit Type (Backend schema field is 'category', nullable)
  const categoryVal = data.category ?? null;
  fields.category = attachEvidence({
    value: categoryVal,
    status: statuses['category'] || (categoryVal ? 'stated' : 'missing'),
  }, 'category');

  const visitTypeVal =
    data.visit_type ||
    (categoryVal ? (categoryVal === 'pregnant' ? 'ANC (Pregnant)' : categoryVal) : null);
  fields.visit_type = attachEvidence({
    value: visitTypeVal,
    status: statuses['category'] || statuses['visit_type'] || (visitTypeVal ? 'stated' : 'missing'),
  }, 'visit_type', ['category']);

  // 3. Visit Date
  fields.visit_date = attachEvidence({
    value: data.visit_date || new Date().toISOString().split('T')[0],
    status: statuses['visit_date'] || 'stated',
  }, 'visit_date');

  // 4. Blood Pressure (handle flat string or observations.systolic_bp / diastolic_bp)
  let bpVal = data.blood_pressure ?? null;
  let bpStatus = statuses['blood_pressure'] || statuses['observations.systolic_bp'] || 'missing';
  if (!bpVal && data.observations?.systolic_bp && data.observations?.diastolic_bp) {
    bpVal = `${data.observations.systolic_bp}/${data.observations.diastolic_bp}`;
    bpStatus = statuses['observations.systolic_bp'] || 'stated';
  }
  fields.blood_pressure = attachEvidence({
    value: bpVal,
    status: bpVal ? bpStatus : 'missing',
  }, 'blood_pressure', ['observations.systolic_bp', 'observations.diastolic_bp']);

  // 5. Maternal Weight (handle flat string or observations.weight_kg)
  let weightVal = data.maternal_weight ?? null;
  let weightStatus = statuses['maternal_weight'] || statuses['observations.weight_kg'] || 'missing';
  if (weightVal === null && data.observations?.weight_kg !== undefined && data.observations?.weight_kg !== null) {
    weightVal = `${data.observations.weight_kg} kg`;
    weightStatus = statuses['observations.weight_kg'] || 'stated';
  }
  fields.maternal_weight = attachEvidence({
    value: weightVal,
    status: weightVal ? weightStatus : 'missing',
  }, 'maternal_weight', ['observations.weight_kg']);

  // 6. Services & Supplies (handle flat string or services array)
  let servicesVal = data.services_given ?? null;
  let servicesStatus = statuses['services_given'] || statuses['services'] || 'missing';
  if (!servicesVal && Array.isArray(data.services) && data.services.length > 0) {
    servicesVal = data.services.join(', ');
    servicesStatus = statuses['services'] || 'stated';
  }
  fields.services_given = attachEvidence({
    value: servicesVal,
    status: servicesVal ? servicesStatus : 'missing',
  }, 'services_given', ['services']);

  // 7. Next Follow-up Date (handle flat string or followups array)
  let nextFollowupVal = data.next_follow_up_date ?? null;
  let nextFollowupStatus = statuses['next_follow_up_date'] || statuses['followups'] || 'missing';
  if (!nextFollowupVal && Array.isArray(data.followups) && data.followups.length > 0) {
    nextFollowupVal = data.followups[0].due_date;
    nextFollowupStatus = statuses['followups'] || 'stated';
  }
  fields.next_follow_up_date = attachEvidence({
    value: nextFollowupVal,
    status: nextFollowupVal ? nextFollowupStatus : 'missing',
  }, 'next_follow_up_date', ['followups']);

  return {
    ...res,
    is_demo_mode: isDemo,
    fields,
    extracted_data: data,
    field_status: statuses,
    field_statuses: statuses,
    confirmation_text: res.confirmation_text || '',
    clarification_questions: res.clarification_questions || [],
    needs_clarification: Boolean(res.needs_clarification),
    missing_fields: res.missing_fields || [],
    unresolved_fields: data.unresolved_fields || [],
    warnings: res.warnings || [],
  };
}

// -------------------------------------------------------------
// 0. GET /api/health
// -------------------------------------------------------------
export async function checkHealth() {
  if (USE_MOCKS) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    return MOCK_HEALTH;
  }
  return request('/api/health');
}

// -------------------------------------------------------------
// 1. POST /api/visits/extract
// -------------------------------------------------------------
export async function extractVisit(transcript, language = 'hi-IN') {
  if (USE_MOCKS) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const parsed = extractStructuredVisitFromTranscript(transcript);
    const fields = { ...parsed.fields };

    // Prompt 2.2 Acceptance Test: at least one missing and one uncertain field in mock mode
    if (!fields.maternal_weight || fields.maternal_weight.value === null) {
      fields.maternal_weight = { value: null, status: 'missing' };
    }
    const hasUncertain = Object.values(fields).some((f) => f.status === 'uncertain');
    if (!hasUncertain) {
      if (fields.services_given && fields.services_given.value) {
        fields.services_given = { ...fields.services_given, status: 'uncertain' };
      } else {
        fields.blood_pressure = { value: fields.blood_pressure?.value || '120/80', status: 'uncertain' };
      }
    }

    // Prompt 5.1: Mock evidence and conflict support
    if (fields.beneficiary_name?.value) {
      fields.beneficiary_name.evidence = `${fields.beneficiary_name.value} ka visit kiya`;
      fields.beneficiary_name.source = 'rule';
    }
    if (fields.blood_pressure?.value) {
      fields.blood_pressure.evidence = `BP ${fields.blood_pressure.value} normal tha`;
      fields.blood_pressure.source = 'rule';
      fields.blood_pressure.conflicting_phrases = ['actually BP 124/82'];
    }
    if (fields.maternal_weight?.value) {
      fields.maternal_weight.evidence = `wazan ${fields.maternal_weight.value}`;
      fields.maternal_weight.source = 'rule';
    }
    // visit_date deliberately left without evidence to test additive behavior (one with none)

    return {
      ...parsed,
      fields,
      is_demo_mode: true,
      mode: 'demo',
      draft_id: `draft_mock_${Date.now()}`,
      clarification_questions: parsed.warnings || [],
      needs_clarification: false,
      unresolved_fields: [],
      language,
    };
  }

  // Sends raw transcript as spoken/entered to preserve original input
  // Backend accepts: 'en-IN', 'hi-IN', 'kn-IN'
  const backendLang =
    language === 'hi-en' ? 'hi-IN' : language === 'kn-en' ? 'kn-IN' : language || 'en-IN';

  const response = await request('/api/visits/extract', {
    method: 'POST',
    body: JSON.stringify({ transcript, language: backendLang }),
  });

  return normalizeExtractResponse(response);
}

// -------------------------------------------------------------
// 2. POST /api/visits
// -------------------------------------------------------------
export async function saveVisit(visitPayload) {
  // Normalize payload to Person 2's documented safeguard shape:
  // { draft_id: "...", visit: {...}, confirmed: true, create_beneficiary: true/false }
  let finalBody = {};
  if (visitPayload.visit) {
    finalBody = {
      ...(visitPayload.draft_id ? { draft_id: visitPayload.draft_id } : {}),
      confirmed: visitPayload.confirmed !== undefined ? visitPayload.confirmed : true,
      create_beneficiary: Boolean(visitPayload.create_beneficiary),
      visit: visitPayload.visit,
    };
  } else {
    const isNew = !visitPayload.beneficiary_id;
    finalBody = {
      ...(visitPayload.draft_id ? { draft_id: visitPayload.draft_id } : {}),
      confirmed: true,
      create_beneficiary: isNew,
      visit: visitPayload,
    };
  }

  if (USE_MOCKS) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const visitDetails = finalBody.visit || {};
    let targetBeneficiaryId = visitDetails.beneficiary_id;

    if (finalBody.create_beneficiary || !targetBeneficiaryId) {
      targetBeneficiaryId = Math.max(...MOCK_BENEFICIARIES.map((b) => Number(b.id) || 0), 0) + 1;
      const newBeneficiary = {
        id: targetBeneficiaryId,
        name: visitDetails.beneficiary_name || 'New Beneficiary',
        age: visitDetails.age || 25,
        category: visitDetails.category || 'other',
        village: visitDetails.village || 'Rampur Village',
        village_or_ward: visitDetails.village || 'Rampur Village',
        created_at: new Date().toISOString(),
        last_visit_date: visitDetails.visit_date || new Date().toISOString().split('T')[0],
      };
      MOCK_BENEFICIARIES.push(newBeneficiary);
    } else {
      const existing = MOCK_BENEFICIARIES.find((b) => b.id === targetBeneficiaryId);
      if (existing) {
        existing.last_visit_date = visitDetails.visit_date || new Date().toISOString().split('T')[0];
      }
    }

    const newVisitId = Math.floor(10 + Math.random() * 90);
    const createdFollowups = (visitDetails.followups || []).map((f, idx) => {
      const newF = {
        id: Math.floor(100 + Math.random() * 900) + idx,
        visit_id: newVisitId,
        beneficiary_id: targetBeneficiaryId,
        beneficiary_name: visitDetails.beneficiary_name || 'Beneficiary',
        due_date: f.due_date,
        reason: f.reason || 'Scheduled follow-up',
        status: 'pending',
        created_at: new Date().toISOString(),
      };
      mockFollowups.unshift(newF);
      return newF;
    });

    const newVisit = {
      id: newVisitId,
      beneficiary_id: targetBeneficiaryId,
      beneficiary_name: visitDetails.beneficiary_name || 'Beneficiary',
      visit_date: visitDetails.visit_date || new Date().toISOString().split('T')[0],
      transcript: visitDetails.transcript || '',
      language: visitDetails.language || 'en-IN',
      observations: visitDetails.observations || {},
      services: visitDetails.services || [],
      notes: visitDetails.notes || null,
      confirmed: true,
      created_at: new Date().toISOString(),
      followups: createdFollowups,
    };

    mockVisits.unshift(newVisit);

    if (!MOCK_BENEFICIARY_HISTORY[targetBeneficiaryId]) {
      MOCK_BENEFICIARY_HISTORY[targetBeneficiaryId] = {
        beneficiary: MOCK_BENEFICIARIES.find((b) => b.id === targetBeneficiaryId) || {
          id: targetBeneficiaryId,
          name: visitDetails.beneficiary_name || 'Beneficiary',
          village_or_ward: visitDetails.village || 'Rampur Village',
        },
        visits: [newVisit],
      };
    } else {
      MOCK_BENEFICIARY_HISTORY[targetBeneficiaryId].visits.unshift(newVisit);
    }

    return {
      visit: newVisit,
      beneficiary_id: targetBeneficiaryId,
      followups: createdFollowups,
    };
  }

  return request('/api/visits', {
    method: 'POST',
    body: JSON.stringify(finalBody),
  });
}

// -------------------------------------------------------------
// 3. GET /api/beneficiaries
// -------------------------------------------------------------
export async function getBeneficiaries(query = '') {
  if (USE_MOCKS) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    if (!query) {
      return MOCK_BENEFICIARIES.map((b) => ({
        ...b,
        village_or_ward: b.village || b.village_or_ward || 'Rampur Village',
        last_visit_date: b.last_visit_date || (b.created_at ? b.created_at.slice(0, 10) : 'None recorded'),
      }));
    }
    const lowerQuery = String(query).toLowerCase().trim();
    return MOCK_BENEFICIARIES.filter(
      (b) =>
        (b.name && b.name.toLowerCase().includes(lowerQuery)) ||
        String(b.id).toLowerCase().includes(lowerQuery) ||
        (b.village && b.village.toLowerCase().includes(lowerQuery)) ||
        (b.village_or_ward && b.village_or_ward.toLowerCase().includes(lowerQuery))
    ).map((b) => ({
      ...b,
      village_or_ward: b.village || b.village_or_ward || 'Rampur Village',
      last_visit_date: b.last_visit_date || (b.created_at ? b.created_at.slice(0, 10) : 'None recorded'),
    }));
  }

  // Backend accepts both 'name' and 'q' as aliases
  const endpoint = query
    ? `/api/beneficiaries?name=${encodeURIComponent(query)}&q=${encodeURIComponent(query)}`
    : '/api/beneficiaries';
  const records = await request(endpoint);
  // Ensure village, village_or_ward, and last_visit_date are present for UI display
  return (Array.isArray(records) ? records : []).map((b) => ({
    ...b,
    village_or_ward: b.village || b.village_or_ward || 'Rampur Village',
    last_visit_date: b.last_visit_date || (b.created_at ? b.created_at.slice(0, 10) : 'None recorded'),
  }));
}

// -------------------------------------------------------------
// 4. GET /api/beneficiaries/:id/history
// -------------------------------------------------------------
export async function getBeneficiaryHistory(beneficiaryId) {
  if (USE_MOCKS) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    const targetId = Number(beneficiaryId) || beneficiaryId;
    const record =
      MOCK_BENEFICIARY_HISTORY[targetId] ||
      MOCK_BENEFICIARY_HISTORY[beneficiaryId] || {
        beneficiary: MOCK_BENEFICIARIES.find(
          (b) => b.id === targetId || String(b.id) === String(beneficiaryId)
        ) || {
          id: targetId,
          name: 'Beneficiary',
          village_or_ward: 'Rampur Village',
        },
        visits: mockVisits.filter(
          (v) =>
            v.beneficiary_id === targetId ||
            String(v.beneficiary_id) === String(beneficiaryId)
        ),
      };
    return record;
  }

  return request(`/api/beneficiaries/${beneficiaryId}/history`);
}

// -------------------------------------------------------------
// 5. GET /api/followups
// -------------------------------------------------------------
export async function getFollowups(filterOrOptions = 'pending') {
  let status = null;
  let dueDate = null;

  if (typeof filterOrOptions === 'string') {
    // If 'all', omit status filter (backend rejects status=all with HTTP 422)
    if (filterOrOptions && filterOrOptions !== 'all') {
      status = filterOrOptions;
    }
  } else if (typeof filterOrOptions === 'object' && filterOrOptions !== null) {
    if (filterOrOptions.status && filterOrOptions.status !== 'all') {
      status = filterOrOptions.status;
    }
    dueDate = filterOrOptions.due_date || filterOrOptions.dueDate || null;
  }

  if (USE_MOCKS) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    let result = [...mockFollowups];
    if (status) {
      result = result.filter((f) => f.status === status);
    }
    if (dueDate) {
      result = result.filter((f) => f.due_date === dueDate);
    }
    return result;
  }

  const params = new URLSearchParams();
  if (status) params.append('status', status);
  if (dueDate) params.append('due_date', dueDate);

  const queryString = params.toString();
  const endpoint = queryString ? `/api/followups?${queryString}` : '/api/followups';
  return request(endpoint);
}

// -------------------------------------------------------------
// 6. PATCH /api/followups/:id
// -------------------------------------------------------------
export async function updateFollowup(followupId, updateData) {
  if (USE_MOCKS) {
    await new Promise((resolve) => setTimeout(resolve, 200));
    const targetId = Number(followupId) || followupId;
    const index = mockFollowups.findIndex(
      (f) => f.id === targetId || String(f.id) === String(followupId)
    );
    if (index !== -1) {
      mockFollowups[index] = { ...mockFollowups[index], ...updateData };
      return mockFollowups[index];
    }
    throw new ApiError(`Follow-up ${followupId} not found`, 404);
  }

  return request(`/api/followups/${followupId}`, {
    method: 'PATCH',
    body: JSON.stringify(updateData),
  });
}

// -------------------------------------------------------------
// 7. GET /api/briefing (Daily Spoken Briefing from Person 2)
// -------------------------------------------------------------
export async function getBriefing() {
  if (USE_MOCKS) {
    await new Promise((resolve) => setTimeout(resolve, 200));
    return MOCK_BRIEFING;
  }

  return request('/api/briefing');
}
