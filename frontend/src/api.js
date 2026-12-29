/*
 * API client for Khoj — all backend fetch() calls are isolated here,
 * completely outside React UI components.
 */

const API_BASE = '/api';

async function requestJSON(path) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: { Accept: 'application/json' },
    });
  } catch {
    const err = new Error('Unable to load company. Please check your connection.');
    err.isNetworkError = true;
    throw err;
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (body && body.error) message = body.error;
    } catch {
      // Keep default error message
    }
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  return response.json();
}

export function searchCompanies({ query, match = 'ALL', status = 'ALL', state = 'ALL', page = 1, limit = 25 }) {
  const params = new URLSearchParams({
    q: query,
    match,
    status,
    state,
    page: String(page),
    limit: String(limit),
  });
  return requestJSON(`/search?${params.toString()}`);
}

export function getCompanyByCIN(cin) {
  return requestJSON(`/companies/${encodeURIComponent(cin)}`);
}

export function listCompanies({ status = 'ALL', state = 'ALL', page = 1, limit = 25 } = {}) {
  const params = new URLSearchParams({
    status,
    state,
    page: String(page),
    limit: String(limit),
  });
  return requestJSON(`/companies?${params.toString()}`);
}

export function getFilters() {
  return requestJSON('/filters');
}

export function getStats() {
  return requestJSON('/stats');
}
