/*
 * Shared CSV utilities used by database scripts and backend data loader.
 */
'use strict';

const fs = require('fs');

function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter(r => !(r.length === 1 && r[0] === ''));
}

function escapeCSV(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function toCSV(headers, objects) {
  const lines = [headers.map(escapeCSV).join(',')];
  for (const obj of objects) {
    lines.push(headers.map(h => escapeCSV(obj[h])).join(','));
  }
  return lines.join('\n') + '\n';
}

function readCSVObjects(filePath, { numericFields = [], booleanFields = [] } = {}) {
  const numericSet = new Set(numericFields);
  const booleanSet = new Set(booleanFields);
  const parsed = parseCSV(fs.readFileSync(filePath, 'utf8'));
  const headers = parsed[0].map(h => h.trim());
  return parsed.slice(1).map(cols => {
    const obj = {};
    headers.forEach((h, i) => {
      const val = cols[i] ?? '';
      if (numericSet.has(h)) {
        obj[h] = val === '' ? null : Number(val);
      } else if (booleanSet.has(h)) {
        obj[h] = val === 'true';
      } else {
        obj[h] = val;
      }
    });
    return obj;
  });
}

module.exports = {
  parseCSV,
  escapeCSV,
  toCSV,
  readCSVObjects,
};
