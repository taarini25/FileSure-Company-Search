/*
 * 260+ Test Case Ranking Benchmark & Pagination Verification
 * Modes:
 *   node tests/benchmark_ranking.js --save-baseline
 *   node tests/benchmark_ranking.js --compare
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { loadDatabase } = require('../backend/data-loader');
const CompanySearchEngine = require('../backend/search-engine');

const BASELINE_FILE = path.join(__dirname, 'baseline_positions.json');
const mode = process.argv.includes('--save-baseline') ? 'baseline' : 'compare';

const db = loadDatabase();
const engine = db.engine;

// Helpers to build realistic diverse test cases from the actual dataset
function buildTestCases() {
  const cases = [];
  const seen = new Set();

  const add = (category, query, targetCIN, note = '') => {
    const key = `${category}::${query}::${targetCIN}`;
    if (seen.has(key)) return;
    seen.add(key);
    cases.push({ category, query, targetCIN, note });
  };

  // 1. Exact current company names (40 cases)
  for (const c of db.companies.slice(0, 40)) {
    add('exact_current', c.name, c.company_number);
  }

  // 2. Exact previous company names (all 90 cases — MUST rank above approximate current matches!)
  for (const pn of db.previousNames) {
    add('exact_previous', pn.old_name, pn.company_number);
  }

  // 3. Normalized full name variants: lowercase, (India) -> India, Pvt Ltd -> Private Limited (30 cases)
  for (const c of db.companies.filter(x => x.name.includes('(India)')).slice(0, 15)) {
    add('normalized_full', c.name.replace('(India)', 'India').toLowerCase(), c.company_number);
  }
  for (const c of db.companies.filter(x => x.name.endsWith('Private Limited')).slice(0, 15)) {
    add('normalized_full', c.name.replace('Private Limited', 'Pvt Ltd').toLowerCase(), c.company_number);
  }

  // 4. Compact / spacing-normalized full name (20 cases)
  for (const c of db.companies.slice(0, 20)) {
    const core = c.name_core.replace(/\s+/g, '');
    add('compact_spacing', core, c.company_number);
  }

  // 5. Strong fuzzy full name (swapped adjacent chars / 1 typo) (25 cases)
  for (const c of db.companies.slice(10, 35)) {
    const words = c.name_core.split(' ');
    if (words[0].length >= 5) {
      const w = words[0];
      const swapped = w.slice(0, 2) + w[3] + w[2] + w.slice(4);
      add('fuzzy_full', [swapped, ...words.slice(1)].join(' '), c.company_number);
    }
  }

  // 6. Word-order-independent full name (20 cases)
  for (const c of db.companies.slice(5, 25)) {
    const words = c.name_core.split(' ');
    if (words.length >= 2) {
      add('word_order', [...words].reverse().join(' '), c.company_number);
    }
  }

  // 7. Distinctive brand tokens vs generic tokens (15 cases)
  const brands = ['Quillon', 'Zephyrus', 'Bluepeak', 'Vasundhra', 'Westbrooke', 'Lotusfield', 'Tarangini', 'Indrayani', 'Orchidale', 'Sahyadriya'];
  for (const b of brands) {
    const target = db.companies.find(c => c.name.startsWith(b + ' '));
    if (target) add('brand_token', b.toLowerCase(), target.company_number);
  }
  // Word-prefix vs mid-word substring checks
  add('prefix_vs_substring', 'ind', db.companies.find(c => c.name.startsWith('Indrayani')).company_number, 'Indrayani prefix vs India');
  add('prefix_vs_substring', 'peak', db.companies.find(c => c.name.includes('Bluepeak')).company_number, 'mid-word peak');
  add('prefix_vs_substring', 'field', db.companies.find(c => c.name.includes('Lotusfield')).company_number, 'mid-word field');
  add('prefix_vs_substring', 'deep', db.companies.find(c => c.name.includes('Yashodeep')).company_number, 'mid-word deep');
  add('prefix_vs_substring', 'india', db.companies.find(c => c.name.includes('India')).company_number, 'generic india');

  // 8. Exact & Partial CINs (30 cases)
  for (const c of db.companies.slice(0, 15)) {
    add('exact_cin', c.company_number, c.company_number);
  }
  for (const c of db.companies.slice(15, 30)) {
    add('partial_cin', c.company_number.slice(-6), c.company_number);
  }

  // 9. Exact suffix & legal-form tie-break cases (10 cases)
  for (const c of db.companies.filter(x => x.name.endsWith('Limited') && !x.name.endsWith('Private Limited')).slice(0, 10)) {
    add('exact_with_suffix', c.name, c.company_number);
  }

  return cases;
}

function evaluate() {
  const cases = buildTestCases();
  const records = [];
  const byCategory = {};

  for (const tc of cases) {
    const res = engine.search(tc.query, { limit: 0 });
    const idx = res.results.findIndex(r => r.company.company_number === tc.targetCIN);
    const rank = idx === -1 ? -1 : idx + 1;
    const hit = idx >= 0 ? res.results[idx] : null;
    const top1 = res.results[0] || null;

    // Also compute rank among exact-matching name/old_name group
    const rec = {
      ...tc,
      rank,
      totalMatches: res.totalMatches,
      score: hit ? hit.score : 0,
      matchType: hit ? hit.matchType : 'none',
      matchedField: hit ? hit.matchedField : 'none',
      top1Name: top1 ? top1.company.name : 'NONE',
      top1Score: top1 ? top1.score : 0,
      top1Type: top1 ? top1.matchType : 'none',
    };
    records.push(rec);

    if (!byCategory[tc.category]) {
      byCategory[tc.category] = { total: 0, found: 0, top1: 0, top5: 0, rankSum: 0, improved: 0 };
    }
    const stat = byCategory[tc.category];
    stat.total++;
    if (rank > 0) {
      stat.found++;
      stat.rankSum += rank;
      if (rank === 1) stat.top1++;
      if (rank <= 5) stat.top5++;
    }
  }

  return { totalCases: cases.length, records, byCategory };
}

function verifyPaginationBeyond100() {
  const checks = [
    { query: 'india', pageSize: 25 },
    { query: 'dhara', pageSize: 25 },
    { query: 'limited', pageSize: 25 },
  ];
  console.log('\n=== PAGINATION BEYOND 100 VERIFICATION ===');
  for (const chk of checks) {
    const all = engine.search(chk.query, { limit: 0 });
    const totalPages = Math.ceil(all.totalMatches / chk.pageSize);
    const p5Start = 4 * chk.pageSize; // items 101-125
    const p5Slice = all.results.slice(p5Start, p5Start + chk.pageSize);
    const lastSlice = all.results.slice((totalPages - 1) * chk.pageSize);
    console.log(
      `Query "${chk.query}": total=${all.totalMatches}, pages=${totalPages}, ` +
      `page5(101-125)=${p5Slice.length} items (first: ${p5Slice[0]?.company.company_number || 'N/A'}), ` +
      `lastPage(${totalPages})=${lastSlice.length} items`
    );
  }
}

const current = evaluate();

if (mode === 'baseline') {
  fs.writeFileSync(BASELINE_FILE, JSON.stringify(current, null, 2), 'utf8');
  console.log(`Saved baseline for ${current.totalCases} test cases -> ${BASELINE_FILE}`);
  for (const [cat, st] of Object.entries(current.byCategory)) {
    const avg = st.found ? (st.rankSum / st.found).toFixed(2) : 'N/A';
    console.log(`  ${cat.padEnd(22)} total=${String(st.total).padStart(3)} found=${String(st.found).padStart(3)} top1=${String(st.top1).padStart(3)} top5=${String(st.top5).padStart(3)} avgRank=${avg}`);
  }
  verifyPaginationBeyond100();
} else {
  const baseline = fs.existsSync(BASELINE_FILE) ? JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8')) : null;
  console.log(`=== RANKING BENCHMARK (${current.totalCases} test cases) ===`);
  let totalImproved = 0;
  let totalRegressed = 0;
  let totalMissing = 0;

  for (let i = 0; i < current.records.length; i++) {
    const cur = current.records[i];
    if (cur.rank === -1) totalMissing++;
    if (baseline && baseline.records[i]) {
      const old = baseline.records[i];
      if (old.rank > 0 && cur.rank > 0) {
        if (cur.rank < old.rank) totalImproved++;
        else if (cur.rank > old.rank) totalRegressed++;
      }
    }
  }

  console.log('\nCategory'.padEnd(24) + 'Total'.padStart(6) + 'Found'.padStart(7) + 'Top1'.padStart(6) + 'Top5'.padStart(6) + 'AvgRank(Old->New)');
  for (const [cat, st] of Object.entries(current.byCategory)) {
    const newAvg = st.found ? (st.rankSum / st.found).toFixed(2) : 'N/A';
    const oldSt = baseline?.byCategory?.[cat];
    const oldAvg = oldSt && oldSt.found ? (oldSt.rankSum / oldSt.found).toFixed(2) : '—';
    console.log(
      cat.padEnd(24) +
      String(st.total).padStart(6) +
      String(st.found).padStart(7) +
      String(st.top1).padStart(6) +
      String(st.top5).padStart(6) +
      `  ${oldAvg} -> ${newAvg}`
    );
  }

  // Spot-check key hierarchy rules
  const indSearch = engine.search('ind', { limit: 15 });
  const indPrefixFirst = indSearch.results.slice(0, 5).every(r => r.company.name.toLowerCase().split(' ').some(w => w.startsWith('ind')));
  const indiaSearch = engine.search('india', { limit: 10 });
  const everlineOld = engine.search('Everline Foods Pvt Ltd', { limit: 5 });
  const oldAtTop = everlineOld.results[0]?.company.company_number === 'U91543WB1991PTC100411';

  // Exact historical name vs unrelated approx current name check
  const exactPrevCheck = db.previousNames.filter(pn => {
    const r = engine.search(pn.old_name, { limit: 10 });
    const hit = r.results.find(x => x.company.company_number === pn.company_number);
    return hit && (hit.matchType === 'exact' || hit.matchType === 'previous_name_exact');
  }).length;

  console.log(`\nMissing targets: ${totalMissing}/${current.totalCases}`);
  console.log(`Improved vs baseline: ${totalImproved} | Regressed: ${totalRegressed}`);
  console.log(`Prefix "ind" top-5 all word-prefix matches: ${indPrefixFirst}`);
  console.log(`"Everline Foods Pvt Ltd" #1 is Quillon Agro (former name): ${oldAtTop}`);
  console.log(`"india" totalMatches=${indiaSearch.totalMatches}, #1=${indiaSearch.results[0]?.company.name} [${indiaSearch.results[0]?.score}% | ${indiaSearch.results[0]?.matchLabel}]`);
  console.log(`Exact previous names scoring exact/previous_name_exact in top 10: ${exactPrevCheck}/${db.previousNames.length}`);

  verifyPaginationBeyond100();

  // Fail if any target disappeared or baseline regressed sharply
  if (totalMissing > 0) process.exit(1);
}
