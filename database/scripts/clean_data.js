const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { parseCSV, escapeCSV, toCSV } = require('./csv-utils');

const ROOT = path.resolve(__dirname, '..', '..');
const INPUT_CSV = path.join(ROOT, 'database', 'raw', 'companies.csv');
const CLEANED_CSV = path.join(ROOT, 'database', 'processed', 'companies-cleaned.csv');
const PREVIOUS_NAMES_CSV = path.join(ROOT, 'database', 'processed', 'previous-names.csv');
const SUMMARY_MD = path.join(ROOT, 'database', 'cleaning-summary.md');

function cleanWhitespace(str) {
  return String(str ?? '').trim().replace(/\s+/g, ' ');
}

function standardizeSuffix(norm) {
  return norm
    .replace(/\bpvt\.?\s+ltd\.?\b/g, 'private limited')
    .replace(/\bprivate\s+ltd\.?\b/g, 'private limited')
    .replace(/\bpvt\.?\s+limited\b/g, 'private limited')
    .replace(/\bltd\.?\b/g, 'limited')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeName(raw) {
  if (!raw || !String(raw).trim()) return '';
  let s = String(raw).toLowerCase();
  // Replace parentheses and punctuation with spaces
  s = s.replace(/[()[\]{},.;:'"&/\\\-_]+/g, ' ');
  s = s.replace(/[^a-z0-9\s]/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  s = standardizeSuffix(s);
  return s;
}

function stripLegalSuffix(norm) {
  if (!norm) return '';
  return norm
    .replace(/\bprivate\s+limited\b$/g, '')
    .replace(/\blimited\b$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactName(norm) {
  return norm ? norm.replace(/[^a-z0-9]/g, '') : '';
}

function buildSearchTokens(nameCore, oldNameCore, state, companyNumber) {
  const set = new Set();
  const addWords = str => {
    if (!str) return;
    for (const w of str.split(/\s+/)) {
      if (w) set.add(w);
    }
  };
  addWords(nameCore);
  addWords(oldNameCore);
  // Keep useful state/CIN tokens separate? Keep search_tokens focused on name words
  // (including core name + old name tokens, without noisy repeated suffix tokens)
  return Array.from(set).join(' ');
}

function isValidISODate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function standardizeDate(raw) {
  const trimmed = cleanWhitespace(raw);
  if (!trimmed) return { value: '', valid: false, changed: false };
  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { value: trimmed, valid: isValidISODate(trimmed), changed: trimmed !== raw };
  }
  // Fallback for DD-MM-YYYY or DD/MM/YYYY
  const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const iso = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    return { value: iso, valid: isValidISODate(iso), changed: true };
  }
  return { value: trimmed, valid: false, changed: trimmed !== raw };
}

function parseCapital(raw) {
  const trimmed = cleanWhitespace(raw);
  if (!trimmed) return { value: null, valid: false, changed: false };
  const stripped = trimmed.replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d+)?$/.test(stripped)) {
    return { value: null, valid: false, changed: false };
  }
  const num = Number(stripped);
  const valid = Number.isFinite(num) && num >= 0;
  return { value: valid ? num : null, valid, changed: stripped !== raw };
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function main() {
  const rawBuffer = fs.readFileSync(INPUT_CSV);
  const rawHashBefore = sha256(rawBuffer);
  const rawText = rawBuffer.toString('utf8');
  const parsed = parseCSV(rawText);
  const headers = parsed[0].map(h => h.trim());
  const rawRows = parsed.slice(1).map((cols, idx) => {
    const obj = { _rowNum: idx + 2 };
    headers.forEach((h, i) => {
      obj[h] = cols[i] ?? '';
    });
    return obj;
  });

  // 1. Quality audit on raw CSV
  const audit = {
    totalRows: rawRows.length,
    columns: headers,
    extraSpaceIssues: {},
    missingValues: {},
    punctuationInNames: { parenIndiaInCurrent: 0, parenIndiaInOld: 0, periodsOrCommas: 0 },
    capitalizationVariants: { currentPvtLtd: 0, currentPrivateLimited: 0, currentLimited: 0, oldPvtLtd: 0, oldPrivateLimited: 0, oldLimited: 0 },
    invalidDates: [],
    reformattedDates: 0,
    invalidCapitals: [],
    reformattedCapitals: 0,
    invalidCINs: [],
    exactDuplicateRows: 0,
    duplicateCINs: [],
    statusCategories: {},
    stateCategories: {},
  };

  for (const h of headers) {
    audit.extraSpaceIssues[h] = 0;
    audit.missingValues[h] = 0;
  }

  const seenExactRows = new Set();
  const seenCINs = new Map();
  const cinRegex = /^[UL]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/;

  for (const r of rawRows) {
    const sig = headers.map(h => r[h]).join('|');
    if (seenExactRows.has(sig)) audit.exactDuplicateRows++;
    seenExactRows.add(sig);

    const cin = String(r.company_number ?? '').trim();
    if (seenCINs.has(cin)) {
      audit.duplicateCINs.push(cin);
    } else {
      seenCINs.set(cin, r._rowNum);
    }
    if (!cinRegex.test(cin)) {
      audit.invalidCINs.push({ row: r._rowNum, cin });
    }

    for (const h of headers) {
      const val = r[h] ?? '';
      if (val === '' || val.trim() === '') {
        audit.missingValues[h]++;
      } else if (val !== cleanWhitespace(val)) {
        audit.extraSpaceIssues[h]++;
      }
    }

    if (/\(India\)/i.test(r.name)) audit.punctuationInNames.parenIndiaInCurrent++;
    if (/\(India\)/i.test(r.old_name)) audit.punctuationInNames.parenIndiaInOld++;
    if (/[.,]/.test(r.name) || /[.,]/.test(r.old_name)) audit.punctuationInNames.periodsOrCommas++;

    if (/\bPvt\.?\s+Ltd\.?\b/i.test(r.name)) audit.capitalizationVariants.currentPvtLtd++;
    else if (/\bPrivate Limited$/.test(r.name)) audit.capitalizationVariants.currentPrivateLimited++;
    else if (/\bLimited$/.test(r.name)) audit.capitalizationVariants.currentLimited++;

    if (r.old_name) {
      if (/\bPvt\.?\s+Ltd\.?\b/i.test(r.old_name)) audit.capitalizationVariants.oldPvtLtd++;
      else if (/\bPrivate Limited$/.test(r.old_name)) audit.capitalizationVariants.oldPrivateLimited++;
      else if (/\bLimited$/.test(r.old_name)) audit.capitalizationVariants.oldLimited++;
    }

    const dt = standardizeDate(r.incorporated);
    if (!dt.valid) audit.invalidDates.push({ row: r._rowNum, cin, value: r.incorporated });
    if (dt.changed) audit.reformattedDates++;

    const cap = parseCapital(r.paid_up_capital_inr);
    if (!cap.valid) audit.invalidCapitals.push({ row: r._rowNum, cin, value: r.paid_up_capital_inr });
    if (cap.changed) audit.reformattedCapitals++;

    const st = cleanWhitespace(r.status);
    audit.statusCategories[st] = (audit.statusCategories[st] || 0) + 1;

    const state = cleanWhitespace(r.state);
    audit.stateCategories[state] = (audit.stateCategories[state] || 0) + 1;
  }

  // 2. First pass: normalize all records while preserving original name & old_name verbatim
  const prepared = rawRows.map(r => {
    const companyNumber = cleanWhitespace(r.company_number);
    const originalName = r.name; // Preserved EXACTLY as in source CSV
    const originalOldName = r.old_name; // Preserved EXACTLY as in source CSV

    const nameNorm = normalizeName(originalName);
    const nameCore = stripLegalSuffix(nameNorm);
    const nameCompact = compactName(nameNorm);
    const nameCoreCompact = compactName(nameCore);

    const oldNameNorm = normalizeName(originalOldName);
    const oldNameCore = stripLegalSuffix(oldNameNorm);
    const oldNameCompact = compactName(oldNameNorm);

    const state = cleanWhitespace(r.state);
    const status = cleanWhitespace(r.status);
    const dateInfo = standardizeDate(r.incorporated);
    const capInfo = parseCapital(r.paid_up_capital_inr);
    const hasOldName = Boolean(originalOldName && originalOldName.trim());

    return {
      company_number: companyNumber,
      name: originalName,
      old_name: originalOldName,
      state,
      incorporated: dateInfo.value,
      status,
      paid_up_capital_inr: capInfo.value,
      name_normalized: nameNorm,
      name_core: nameCore,
      name_compact: nameCompact,
      name_core_compact: nameCoreCompact,
      old_name_normalized: oldNameNorm,
      old_name_core: oldNameCore,
      old_name_compact: oldNameCompact,
      search_tokens: buildSearchTokens(nameCore, oldNameCore, state, companyNumber),
      has_old_name: hasOldName,
    };
  });

  // 3. Cross-record checks (duplicates & old_name collisions)
  const byExactName = new Map();
  const byNormName = new Map();
  const byNormCoreName = new Map();
  const byNormOldName = new Map();

  for (const row of prepared) {
    if (!byExactName.has(row.name)) byExactName.set(row.name, []);
    byExactName.get(row.name).push(row.company_number);

    if (!byNormName.has(row.name_normalized)) byNormName.set(row.name_normalized, []);
    byNormName.get(row.name_normalized).push(row.company_number);

    if (!byNormCoreName.has(row.name_core)) byNormCoreName.set(row.name_core, []);
    byNormCoreName.get(row.name_core).push(row.company_number);

    if (row.has_old_name) {
      if (!byNormOldName.has(row.old_name_normalized)) byNormOldName.set(row.old_name_normalized, []);
      byNormOldName.get(row.old_name_normalized).push(row.company_number);
    }
  }

  let duplicateNameRows = 0;
  let normOnlyDuplicateGroups = 0;
  for (const [normName, cins] of byNormName.entries()) {
    const exactNamesInGroup = new Set(prepared.filter(p => p.name_normalized === normName).map(p => p.name));
    if (cins.length > 1 && exactNamesInGroup.size > 1) {
      normOnlyDuplicateGroups++;
    }
  }

  let sharedOldNameGroups = 0;
  let oldMatchesOtherCurrentCount = 0;
  let oldMatchesSelfCount = 0;
  let reviewFlaggedCount = 0;

  for (const [, cins] of byNormOldName.entries()) {
    if (cins.length > 1) sharedOldNameGroups++;
  }

  const cleanedRows = prepared.map(row => {
    const exactPeers = byExactName.get(row.name) || [];
    const normPeers = byNormName.get(row.name_normalized) || [];
    const duplicateNameFlag = normPeers.length > 1;
    if (duplicateNameFlag) duplicateNameRows++;

    const reasons = [];
    if (exactPeers.length > 1) {
      reasons.push(`duplicate_exact_name(${exactPeers.length})`);
    } else if (normPeers.length > 1) {
      reasons.push(`duplicate_normalized_name(${normPeers.length})`);
    }

    let oldNameCollisionFlag = false;
    if (row.has_old_name) {
      const oldSharedWith = byNormOldName.get(row.old_name_normalized) || [];
      if (oldSharedWith.length > 1) {
        oldNameCollisionFlag = true;
        reasons.push(`old_name_shared_by_${oldSharedWith.length}_companies`);
      }

      if (row.old_name_normalized === row.name_normalized) {
        oldNameCollisionFlag = true;
        oldMatchesSelfCount++;
        reasons.push('old_name_matches_own_current_name');
      }

      const matchingCurrentCINs = (byNormName.get(row.old_name_normalized) || []).filter(c => c !== row.company_number);
      if (matchingCurrentCINs.length > 0) {
        oldNameCollisionFlag = true;
        oldMatchesOtherCurrentCount++;
        reasons.push(`old_name_matches_current_name(${matchingCurrentCINs.length})`);
      }
    }

    const reviewFlag = reasons.length > 0;
    if (reviewFlag) reviewFlaggedCount++;

    return {
      ...row,
      duplicate_name_flag: duplicateNameFlag,
      duplicate_name_count: exactPeers.length,
      old_name_collision_flag: oldNameCollisionFlag,
      review_flag: reviewFlag,
      review_notes: reasons.join('; '),
    };
  });

  // 4. Separate previous-names lookup CSV (every old_name linked to its company_number)
  const previousNameRows = prepared
    .filter(row => row.has_old_name)
    .map(row => {
      const oldSharedWith = byNormOldName.get(row.old_name_normalized) || [];
      const matchingCurrentCINs = (byNormName.get(row.old_name_normalized) || []).filter(c => c !== row.company_number);
      return {
        company_number: row.company_number,
        current_name: row.name,
        old_name: row.old_name,
        old_name_normalized: row.old_name_normalized,
        old_name_core: row.old_name_core,
        old_name_compact: row.old_name_compact,
        shared_by_multiple_companies: oldSharedWith.length > 1,
        shared_company_count: oldSharedWith.length,
        matches_other_current_name: matchingCurrentCINs.length > 0,
        matching_current_company_numbers: matchingCurrentCINs.join('|'),
        state: row.state,
        status: row.status,
      };
    });

  // Write outputs
  const cleanedHeaders = [
    'company_number',
    'name',
    'old_name',
    'state',
    'incorporated',
    'status',
    'paid_up_capital_inr',
    'name_normalized',
    'name_core',
    'name_compact',
    'name_core_compact',
    'old_name_normalized',
    'old_name_core',
    'old_name_compact',
    'search_tokens',
    'has_old_name',
    'duplicate_name_flag',
    'duplicate_name_count',
    'old_name_collision_flag',
    'review_flag',
    'review_notes',
  ];

  const prevHeaders = [
    'company_number',
    'current_name',
    'old_name',
    'old_name_normalized',
    'old_name_core',
    'old_name_compact',
    'shared_by_multiple_companies',
    'shared_company_count',
    'matches_other_current_name',
    'matching_current_company_numbers',
    'state',
    'status',
  ];

  fs.writeFileSync(CLEANED_CSV, toCSV(cleanedHeaders, cleanedRows), 'utf8');
  fs.writeFileSync(PREVIOUS_NAMES_CSV, toCSV(prevHeaders, previousNameRows), 'utf8');

  // 5. Verification checks (re-read generated files from disk!)
  const rawHashAfter = sha256(fs.readFileSync(INPUT_CSV));
  const cleanedDisk = parseCSV(fs.readFileSync(CLEANED_CSV, 'utf8'));
  const cleanedDiskRows = cleanedDisk.slice(1).map(cols => Object.fromEntries(cleanedDisk[0].map((h, i) => [h, cols[i]])));
  const prevDisk = parseCSV(fs.readFileSync(PREVIOUS_NAMES_CSV, 'utf8'));
  const prevDiskRows = prevDisk.slice(1).map(cols => Object.fromEntries(prevDisk[0].map((h, i) => [h, cols[i]])));

  const rawCINSet = new Set(rawRows.map(r => r.company_number.trim()));
  const cleanedCINSet = new Set(cleanedDiskRows.map(r => r.company_number));
  const missingCINs = [...rawCINSet].filter(c => !cleanedCINSet.has(c));
  const extraCINs = [...cleanedCINSet].filter(c => !rawCINSet.has(c));

  const rawOldPairs = new Set(rawRows.filter(r => r.old_name.trim()).map(r => `${r.company_number.trim()}::${r.old_name}`));
  const cleanedOldPairs = new Set(cleanedDiskRows.filter(r => r.old_name.trim()).map(r => `${r.company_number}::${r.old_name}`));
  const prevOldPairs = new Set(prevDiskRows.map(r => `${r.company_number}::${r.old_name}`));

  const missingInCleanedOld = [...rawOldPairs].filter(p => !cleanedOldPairs.has(p));
  const missingInPrevOld = [...rawOldPairs].filter(p => !prevOldPairs.has(p));

  const originalNamesPreserved = rawRows.every((r, i) => r.name === cleanedDiskRows[i].name && r.old_name === cleanedDiskRows[i].old_name);
  const allCapitalsNumeric = cleanedDiskRows.every(r => /^\d+$/.test(r.paid_up_capital_inr) && Number.isFinite(Number(r.paid_up_capital_inr)));
  const allDatesValid = cleanedDiskRows.every(r => isValidISODate(r.incorporated));

  // Shared old_name examples for summary
  const sharedOldExamples = [...byNormOldName.entries()]
    .filter(([, cins]) => cins.length > 1)
    .map(([norm, cins]) => ({ norm, cins }));

  // Variant current name duplicate examples (e.g. India vs (India))
  const normOnlyExamples = [...byNormName.entries()]
    .map(([norm, cins]) => {
      const names = [...new Set(prepared.filter(p => p.name_normalized === norm).map(p => p.name))];
      return { norm, cins, names };
    })
    .filter(x => x.cins.length > 1 && x.names.length > 1);

  const duplicateExactGroups = [...byExactName.entries()].filter(([, cins]) => cins.length > 1).sort((a, b) => b[1].length - a[1].length);

  // Build cleaning-summary.md
  const summaryLines = [
    '# Company Database Cleaning Summary',
    '',
    'This report summarizes the cleaning, validation, and search-preparation performed on [`data/companies.csv`](data/companies.csv).',
    'The source CSV was **not modified** and **no records were deleted or merged**.',
    '',
    '## Output Files',
    '- **Source (untouched):** `data/companies.csv`',
    '- **Cleaned dataset:** `data/companies-cleaned.csv` (`' + cleanedDiskRows.length + '` rows, `' + cleanedHeaders.length + '` columns)',
    '- **Previous names lookup:** `data/previous-names.csv` (`' + prevDiskRows.length + '` rows, `' + prevHeaders.length + '` columns)',
    '- **Cleaning script:** `scripts/clean_data.js`',
    '',
    '## Data Quality Checks (Source CSV)',
    '| Check | Result |',
    '| --- | --- |',
    `| Total rows | ${audit.totalRows} |`,
    `| Exact duplicate rows | ${audit.exactDuplicateRows} |`,
    `| Duplicate \`company_number\` (CIN) | ${audit.duplicateCINs.length} |`,
    `| Invalid CIN format | ${audit.invalidCINs.length} |`,
    `| Leading / trailing / extra internal spaces | ${Object.values(audit.extraSpaceIssues).reduce((a, b) => a + b, 0)} |`,
    `| Missing values (non-\`old_name\` columns) | ${Object.entries(audit.missingValues).filter(([k]) => k !== 'old_name').reduce((a, [, v]) => a + v, 0)} |`,
    `| Empty \`old_name\` values (expected for companies never renamed) | ${audit.missingValues.old_name} |`,
    `| Invalid incorporation dates | ${audit.invalidDates.length} |`,
    `| Dates reformatted to ISO \`YYYY-MM-DD\` | ${audit.reformattedDates} |`,
    `| Invalid \`paid_up_capital_inr\` entries | ${audit.invalidCapitals.length} |`,
    `| Capital entries stripped/converted to numeric | ${audit.reformattedCapitals} |`,
    `| Parenthetical \`(India)\` punctuation in current names | ${audit.punctuationInNames.parenIndiaInCurrent} |`,
    `| Parenthetical \`(India)\` punctuation in \`old_name\` | ${audit.punctuationInNames.parenIndiaInOld} |`,
    `| Status categories preserved intact | ${Object.entries(audit.statusCategories).map(([k, v]) => `${k} (${v})`).join(', ')} |`,
    '',
    '## Changes & Search-Ready Fields Added',
    '- **Original columns preserved verbatim:** `company_number` (string), `name` (exact registered name), `old_name` (exact previous name), `state`, `incorporated` (`YYYY-MM-DD`), `status` (unchanged categories), `paid_up_capital_inr` (numeric integer).',
    '- **Current-name search fields:**',
    '  - `name_normalized`: lowercase, punctuation removed (e.g. `(India)` → `india`), legal suffixes standardized (`Pvt Ltd` → `private limited`, `Ltd` → `limited`).',
    '  - `name_core`: `name_normalized` with legal suffixes (`private limited`, `limited`) removed — ideal for partial and middle-word search.',
    '  - `name_compact`: `name_normalized` with all spaces removed — handles merged/split spacing queries.',
    '  - `name_core_compact`: `name_core` with all spaces removed.',
    '- **Previous-name search fields:**',
    '  - `old_name_normalized`, `old_name_core`, `old_name_compact` (same normalization rules as current names).',
    '  - `has_old_name`: boolean flag (`true` for the `' + prevDiskRows.length + '` companies with a recorded previous name).',
    '- **Combined token index:** `search_tokens` — deduplicated lowercase word tokens across both `name_core` and `old_name_core` to support word-order-independent and middle-word searches.',
    '- **Review flags:** `duplicate_name_flag`, `duplicate_name_count`, `old_name_collision_flag`, `review_flag`, and `review_notes`.',
    '',
    '## Suffix & Formatting Observations',
    `- **Current \`name\` suffixes:** \`Private Limited\` (${audit.capitalizationVariants.currentPrivateLimited}), \`Limited\` (${audit.capitalizationVariants.currentLimited}).`,
    `- **\`old_name\` suffixes:** \`Private Limited\` (${audit.capitalizationVariants.oldPrivateLimited}), \`Pvt Ltd\` (${audit.capitalizationVariants.oldPvtLtd}), \`Limited\` (${audit.capitalizationVariants.oldLimited}).`,
    '  - *Note:* In the source CSV, `old_name` mixes `Pvt Ltd` and `Private Limited`. Originals are preserved untouched, and both normalize to `private limited` in the normalized fields.',
    `- **\`(India)\` vs \`India\`:** ${audit.punctuationInNames.parenIndiaInCurrent} current names use \`(India)\`; normalization strips the parentheses so both search identically.`,
    '',
    '## Items Flagged for Review (Nothing Merged or Deleted)',
    `- **Total rows with \`review_flag = true\`:** **${reviewFlaggedCount}**`,
    `- **Duplicate current names (different CINs):** **${duplicateExactGroups.length}** exact duplicate name groups (**${duplicateNameRows}** rows flagged via normalized matching).`,
    `  - Top repeated names: ${duplicateExactGroups.slice(0, 6).map(([n, c]) => `\`${n}\` (${c})`).join(', ')}.`,
    `- **Variant-only name duplicates (e.g., \`India\` vs \`(India)\`):** **${normOnlyDuplicateGroups}** groups.`,
  ];

  if (normOnlyExamples.length > 0) {
    for (const ex of normOnlyExamples) {
      summaryLines.push(`  - \`${ex.norm}\`: ${ex.names.map(n => `\`${n}\``).join(' vs ')} (CINs: ${ex.cins.join(', ')})`);
    }
  }

  summaryLines.push(`- **Previous names shared by multiple companies:** **${sharedOldNameGroups}** normalized \`old_name\` values.`);
  for (const ex of sharedOldExamples) {
    summaryLines.push(`  - \`${ex.norm}\` → CINs: ${ex.cins.join(', ')}`);
  }

  summaryLines.push(
    `- **Previous names matching another company's current name:** **${oldMatchesOtherCurrentCount}** records (these are preserved in both files and flagged with \`old_name_collision_flag = true\` so the search engine can return both the current entity and the formerly named entity).`,
    `- **Previous name matching its own current name:** **${oldMatchesSelfCount}** records.`,
    '',
    '## Verification Results',
    '| Verification Check | Status |',
    '| --- | --- |',
    `| Source CSV unchanged (SHA-256 match) | ${rawHashBefore === rawHashAfter ? 'PASS' : 'FAIL'} |`,
    `| All 600 company records retained | ${cleanedDiskRows.length === 600 && rawRows.length === 600 ? 'PASS' : 'FAIL'} (${cleanedDiskRows.length}/600) |`,
    `| Zero missing or extra \`company_number\`s | ${missingCINs.length === 0 && extraCINs.length === 0 ? 'PASS' : 'FAIL'} |`,
    `| All original \`name\` & \`old_name\` values preserved verbatim | ${originalNamesPreserved ? 'PASS' : 'FAIL'} |`,
    `| All ${rawOldPairs.size} historic name links preserved in \`companies-cleaned.csv\` | ${missingInCleanedOld.length === 0 ? 'PASS' : 'FAIL'} |`,
    `| All ${rawOldPairs.size} historic name links preserved in \`previous-names.csv\` | ${missingInPrevOld.length === 0 ? 'PASS' : 'FAIL'} |`,
    `| All \`incorporated\` dates valid ISO \`YYYY-MM-DD\` | ${allDatesValid ? 'PASS' : 'FAIL'} |`,
    `| All \`paid_up_capital_inr\` values strictly numeric | ${allCapitalsNumeric ? 'PASS' : 'FAIL'} |`,
    ''
  );

  fs.writeFileSync(SUMMARY_MD, summaryLines.join('\n'), 'utf8');

  // Print concise verification report & first 5 rows of companies-cleaned.csv
  console.log('=== CLEANING & VERIFICATION COMPLETE ===');
  console.log(`Source SHA-256 unchanged: ${rawHashBefore === rawHashAfter}`);
  console.log(`Raw rows: ${rawRows.length} | Cleaned rows: ${cleanedDiskRows.length} | Previous-names rows: ${prevDiskRows.length}`);
  console.log(`Missing CINs: ${missingCINs.length} | Extra CINs: ${extraCINs.length}`);
  console.log(`Old-name links raw: ${rawOldPairs.size} | in cleaned: ${cleanedOldPairs.size} | in previous-names.csv: ${prevOldPairs.size}`);
  console.log(`Missing old-name links (cleaned): ${missingInCleanedOld.length} | (previous-names.csv): ${missingInPrevOld.length}`);
  console.log(`Original names preserved verbatim: ${originalNamesPreserved}`);
  console.log(`All dates valid ISO YYYY-MM-DD: ${allDatesValid}`);
  console.log(`All capitals numeric: ${allCapitalsNumeric}`);
  console.log(`Review-flagged rows: ${reviewFlaggedCount}`);
  console.log(`  - Duplicate normalized current name rows: ${duplicateNameRows}`);
  console.log(`  - Variant-only duplicate groups (India vs (India)): ${normOnlyDuplicateGroups}`);
  console.log(`  - Shared old_name groups: ${sharedOldNameGroups}`);
  console.log(`  - old_name matches another company's current name: ${oldMatchesOtherCurrentCount}`);
  console.log(`  - old_name matches own current name: ${oldMatchesSelfCount}`);
  console.log('\n=== FIRST 5 ROWS OF companies-cleaned.csv ===');
  console.log(cleanedHeaders.join(','));
  for (let i = 1; i <= 5; i++) {
    console.log(cleanedDisk[i].map(escapeCSV).join(','));
  }
}

main();
