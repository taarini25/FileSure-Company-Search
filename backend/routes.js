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

  // GET /api/search?q=...&status=ALL&state=ALL&match=ALL&limit=50
  if (pathname === '/api/search') {
    const q = (searchParams.get('q') || '').trim();
    const status = searchParams.get('status') || 'ALL';
    const state = searchParams.get('state') || 'ALL';
    const matchFilter = searchParams.get('match') || 'ALL';
    const rawLimit = Number(searchParams.get('limit'));
    const limit = Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(rawLimit, config.MAX_LIMIT)
      : config.DEFAULT_LIMIT;

    const start = performance.now();
    const outcome = db.engine.search(q, { status, state, matchFilter, limit });
    const elapsedMs = Math.round((performance.now() - start) * 100) / 100;

    sendJSON(res, 200, {
      query: outcome.query.raw,
      normalizedQuery: outcome.query.norm,
      totalMatches: outcome.totalMatches,
      returned: outcome.results.length,
      elapsedMs,
      results: outcome.results,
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

    const start = (page - 1) * limit;
    sendJSON(res, 200, {
      total: filtered.length,
      page,
      limit,
      companies: filtered.slice(start, start + limit),
    });
    return true;
  }

  sendJSON(res, 404, { error: 'API route not found' });
  return true;
}

module.exports = { handleApiRequest };
