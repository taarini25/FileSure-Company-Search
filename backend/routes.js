/*
 * REST API route handlers for the Company Search Website.
 */
'use strict';

const config = require('./config');

function sendJSON(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function handleApiRequest(req, res, url, db) {
  const { pathname, searchParams } = url;

  if (req.method !== 'GET') {
    sendJSON(res, 405, { error: 'Method not allowed' });
    return true;
  }

  // GET /api/health
  if (pathname === '/api/health') {
    sendJSON(res, 200, { ok: true, companiesLoaded: db.companies.length });
    return true;
  }

  // GET /api/stats
  if (pathname === '/api/stats') {
    sendJSON(res, 200, db.stats);
    return true;
  }

  // GET /api/filters
  if (pathname === '/api/filters') {
    sendJSON(res, 200, {
      statuses: db.statuses,
      states: db.states,
      matchTypes: ['ALL', 'current', 'previous', 'cin'],
    });
    return true;
  }

  // GET /api/search?q=...&status=ALL&state=ALL&match=ALL&page=1&limit=25
  if (pathname === '/api/search') {
    const q = (searchParams.get('q') || '').trim();
    const status = searchParams.get('status') || 'ALL';
    const state = searchParams.get('state') || 'ALL';
    const matchFilter = searchParams.get('match') || 'ALL';
    const rawLimit = Number(searchParams.get('limit'));
    const limit = Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(rawLimit, config.MAX_LIMIT)
      : 25;
    const rawPage = Number(searchParams.get('page'));
    const requestedPage = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

    const start = performance.now();
    // Pass limit: 0 so the engine returns ALL matching results before paginating
    const outcome = db.engine.search(q, { status, state, matchFilter, limit: 0 });
    const elapsedMs = Math.round((performance.now() - start) * 100) / 100;

    const totalMatches = outcome.totalMatches;
    const totalPages = Math.max(1, Math.ceil(totalMatches / limit));
    const page = Math.min(requestedPage, totalPages);
    const sliceStart = (page - 1) * limit;
    const pageResults = outcome.results.slice(sliceStart, sliceStart + limit);

    sendJSON(res, 200, {
      query: outcome.query.raw,
      normalizedQuery: outcome.query.norm,
      totalMatches,
      page,
      limit,
      totalPages,
      returned: pageResults.length,
      elapsedMs,
      results: pageResults,
    });
    return true;
  }

  // GET /api/companies/:cin
  if (pathname.startsWith('/api/companies/')) {
    const cin = decodeURIComponent(pathname.slice('/api/companies/'.length)).trim().toUpperCase();
    const company = db.byCIN.get(cin);
    if (!company) {
      sendJSON(res, 404, { error: 'Company not found', company_number: cin });
      return true;
    }
    sendJSON(res, 200, {
      company,
      previousNames: db.previousByCIN.get(cin) || [],
    });
    return true;
  }

  // GET /api/companies?status=ALL&state=ALL&page=1&limit=25
  if (pathname === '/api/companies') {
    const status = searchParams.get('status') || 'ALL';
    const state = searchParams.get('state') || 'ALL';
    const page = Math.max(1, Number(searchParams.get('page')) || 1);
    const limit = Math.min(config.MAX_LIMIT, Math.max(1, Number(searchParams.get('limit')) || 25));

    const filtered = db.companies.filter(c => {
      if (status !== 'ALL' && c.status !== status) return false;
      if (state !== 'ALL' && c.state !== state) return false;
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * limit;
    sendJSON(res, 200, {
      total: filtered.length,
      page: safePage,
      limit,
      totalPages,
      companies: filtered.slice(start, start + limit),
    });
    return true;
  }

  sendJSON(res, 404, { error: 'API route not found' });
  return true;
}

module.exports = { handleApiRequest };
