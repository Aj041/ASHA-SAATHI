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
  PROPOSED_EXTRACT_RESPONSE,
  MOCK_BENEFICIARIES,
  MOCK_FOLLOWUPS,
  MOCK_BENEFICIARY_HISTORY,
} from './contract';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/+$/, '');
const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';

// In-memory mock storage for stateful mock updates during a session
let mockFollowups = [...MOCK_FOLLOWUPS];
let mockVisits = [...(MOCK_BENEFICIARY_HISTORY['BEN-101']?.visits || [])];

/**
 * Custom Error class for clear UI display
 */
export class ApiError extends Error {
  constructor(message, status = 0, isNetworkError = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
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
      try {
        const errorJson = await res.json();
        if (errorJson.detail) {
          errorMsg = typeof errorJson.detail === 'string' ? errorJson.detail : JSON.stringify(errorJson.detail);
        } else if (errorJson.message) {
          errorMsg = errorJson.message;
        }
      } catch {
        // Response was not JSON
      }
      throw new ApiError(errorMsg, res.status);
    }

    return await res.json();
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    // Genuine network failure (backend down, CORS, offline)
    throw new ApiError(
      `Service unavailable. Unable to connect to backend at ${BASE_URL}.`,
      0,
      true
    );
  }
}

// -------------------------------------------------------------
// 1. POST /api/visits/extract
// -------------------------------------------------------------
export async function extractVisit(transcript, language = 'en-IN') {
  if (USE_MOCKS) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return {
      ...PROPOSED_EXTRACT_RESPONSE,
      transcript,
      language,
    };
  }

  return request('/api/visits/extract', {
    method: 'POST',
    body: JSON.stringify({ transcript, language }),
  });
}

// -------------------------------------------------------------
// 2. POST /api/visits
// -------------------------------------------------------------
export async function saveVisit(visitData) {
  if (USE_MOCKS) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const newVisit = {
      id: `VIS-${Date.now()}`,
      ...visitData,
      confirmation_status: 'confirmed',
      created_at: new Date().toISOString(),
    };
    mockVisits.unshift(newVisit);
    return {
      status: 'success',
      visit_id: newVisit.id,
      message: 'Visit record saved successfully.',
      visit: newVisit,
    };
  }

  return request('/api/visits', {
    method: 'POST',
    body: JSON.stringify(visitData),
  });
}

// -------------------------------------------------------------
// 3. GET /api/beneficiaries
// -------------------------------------------------------------
export async function getBeneficiaries(query = '') {
  if (USE_MOCKS) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    if (!query) {
      return MOCK_BENEFICIARIES;
    }
    const lowerQuery = query.toLowerCase();
    return MOCK_BENEFICIARIES.filter(
      (b) =>
        b.name.toLowerCase().includes(lowerQuery) ||
        b.id.toLowerCase().includes(lowerQuery) ||
        b.village_or_ward.toLowerCase().includes(lowerQuery)
    );
  }

  const endpoint = query ? `/api/beneficiaries?q=${encodeURIComponent(query)}` : '/api/beneficiaries';
  return request(endpoint);
}

// -------------------------------------------------------------
// 4. GET /api/beneficiaries/:id/history
// -------------------------------------------------------------
export async function getBeneficiaryHistory(beneficiaryId) {
  if (USE_MOCKS) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    const record = MOCK_BENEFICIARY_HISTORY[beneficiaryId] || {
      beneficiary: MOCK_BENEFICIARIES.find((b) => b.id === beneficiaryId) || {
        id: beneficiaryId,
        name: 'Beneficiary',
        village_or_ward: 'Rampur Village',
      },
      visits: mockVisits.filter((v) => v.beneficiary_id === beneficiaryId),
    };
    return record;
  }

  return request(`/api/beneficiaries/${beneficiaryId}/history`);
}

// -------------------------------------------------------------
// 5. GET /api/followups
// -------------------------------------------------------------
export async function getFollowups(filter = 'pending') {
  if (USE_MOCKS) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    if (filter === 'all') {
      return mockFollowups;
    }
    return mockFollowups.filter((f) => f.status === filter);
  }

  const endpoint = filter ? `/api/followups?status=${encodeURIComponent(filter)}` : '/api/followups';
  return request(endpoint);
}

// -------------------------------------------------------------
// 6. PATCH /api/followups/:id
// -------------------------------------------------------------
export async function updateFollowup(followupId, updateData) {
  if (USE_MOCKS) {
    await new Promise((resolve) => setTimeout(resolve, 200));
    const index = mockFollowups.findIndex((f) => f.id === followupId);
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
