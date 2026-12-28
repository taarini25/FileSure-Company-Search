/*
 * Zero-dependency HTTP server serving the REST API and static frontend files.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const config = require('./config');
const { loadDatabase } = require('./data-loader');
const { handleApiRequest } = require('./routes');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function serveStatic(req, res, url) {
  const safePath = path.normalize(url.pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(config.FRONTEND_DIR, safePath === path.sep ? 'index.html' : safePath);

  if (!filePath.startsWith(config.FRONTEND_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(config.FRONTEND_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
  });
  fs.createReadStream(filePath).pipe(res);
}

const db = loadDatabase();

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || `${config.HOST}:${config.PORT}`}`);

  if (url.pathname.startsWith('/api/')) {
    handleApiRequest(req, res, url, db);
    return;
  }

  serveStatic(req, res, url);
});

server.listen(config.PORT, config.HOST, () => {
  console.log(`Company Search server running at http://${config.HOST}:${config.PORT}`);
  console.log(`Loaded ${db.stats.totalCompanies} companies (${db.stats.totalPreviousNameLinks} previous-name links)`);
});
