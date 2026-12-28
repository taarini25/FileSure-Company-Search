/*
 * Vercel Serverless Function entry point for all /api/* routes.
 * Reuses the exact backend/data-loader.js and backend/routes.js modules.
 * CSV files are loaded via repo-relative paths and bundled via vercel.json includeFiles.
 */
'use strict';

const { loadDatabase } = require('../backend/data-loader');
const { handleApiRequest } = require('../backend/routes');

// Cached across warm serverless invocations
let cachedDb = null;

function getDb() {
  if (!cachedDb) {
    cachedDb = loadDatabase();
  }
  return cachedDb;
}

module.exports = (req, res) => {
  const host = req.headers.host || 'localhost';
  const url = new URL(req.url, `https://${host}`);
  const db = getDb();
  handleApiRequest(req, res, url, db);
};
