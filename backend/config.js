/*
 * Server configuration loaded from environment variables with safe defaults.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

// Minimal .env loader (no external dependency required)
function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(ROOT, '.env'));

const resolveFromRoot = (envVal, fallbackRel) => {
  if (!envVal) return path.join(ROOT, fallbackRel);
  return path.isAbsolute(envVal) ? envVal : path.join(ROOT, envVal);
};

const FRONTEND_DIST = path.join(ROOT, 'frontend', 'dist');

module.exports = {
  ROOT,
  HOST: process.env.HOST || '127.0.0.1',
  PORT: Number(process.env.PORT) || 3000,
  COMPANIES_CSV: resolveFromRoot(process.env.COMPANIES_CSV, 'database/processed/companies-cleaned.csv'),
  PREVIOUS_NAMES_CSV: resolveFromRoot(process.env.PREVIOUS_NAMES_CSV, 'database/processed/previous-names.csv'),
  FRONTEND_DIR: fs.existsSync(FRONTEND_DIST) ? FRONTEND_DIST : path.join(ROOT, 'frontend'),
  DEFAULT_LIMIT: Number(process.env.SEARCH_DEFAULT_LIMIT) || 50,
  MAX_LIMIT: Number(process.env.SEARCH_MAX_LIMIT) || 200,
};
