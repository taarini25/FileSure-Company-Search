const assert = require('assert');
const { loadDatabase } = require('../backend/data-loader');
const CompanySearchEngine = require('../backend/search-engine');

const db = loadDatabase();
const engine = db.engine;

const testCases = [
  // Exact name
  { query: 'Bluepeak Infra India Limited', expectCIN: 'U26441RJ1988PLC100137', expectType: 'exact', label: 'Exact name' },
  { query: 'bluepeak infra india limited', expectCIN: 'U26441RJ1988PLC100137', expectType: 'exact', label: 'Exact name (lowercase)' },
  { query: 'Girnar Infra (India) Limited', expectCIN: 'U75355DL2019PLC103562', expectType: 'exact', label: 'Exact name with (India)' },
  { query: 'Girnar Infra India Limited', expectCIN: 'U75355DL2019PLC103562', expectType: 'exact', label: 'Exact name ignoring (India) parens' },

  // Previous / old name
  { query: 'Everline Foods Pvt Ltd', expectCIN: 'U91543WB1991PTC100411', expectType: 'previous_name_exact', label: 'Old name (Pvt Ltd)' },
  { query: 'Everline Foods Private Limited', expectCIN: 'U91543WB1991PTC100411', expectType: 'previous_name_exact', label: 'Old name (normalized Private Limited)' },
  { query: 'evrline fods pvt', expectCIN: 'U91543WB1991PTC100411', expectType: 'previous_name', label: 'Misspelled old name' },
  { query: 'Harbourly Electricals Private Limited', expectCIN: 'U16488TG1997PTC100685', expectField: 'old_name', label: 'Old name collision returns former owner too' },

  // Spelling mistakes / missing / extra letters
  { query: 'Bluepeka Infra', expectCIN: 'U26441RJ1988PLC100137', label: 'Spelling mistake (swapped chars)' },
  { query: 'Vasundhara Chemcials', expectNameIncludes: 'Vasundhra Chemicals', label: 'Spelling mistake in both words' },
  { query: 'Quilllon Agor', expectNameIncludes: 'Quillon Agro', label: 'Extra letter + swapped chars' },
  { query: 'Blupk Infra', expectCIN: 'U26441RJ1988PLC100137', label: 'Missing letters (Blupk)' },
  { query: 'Bluepeeak Infraaa', expectCIN: 'U26441RJ1988PLC100137', label: 'Extra repeated letters' },
  { query: 'Chnadika Textlies', expectNameIncludes: 'Chandika Textiles', label: 'Swapped characters in both words' },
  { query: 'Mnahtan Logisitcs', expectNameIncludes: 'Manthan Logistics', label: 'Swapped characters (Mnahtan Logisitcs)' },
  { query: 'Zephyras Healtchare', expectNameIncludes: 'Zephyrus Healthcare', label: 'Spelling + swap (Zephyras Healtchare)' },

  // Incorrect spacing
  { query: 'bluepeakinfra', expectCIN: 'U26441RJ1988PLC100137', label: 'Merged words (no spaces)' },
  { query: 'blue peak infra', expectCIN: 'U26441RJ1988PLC100137', label: 'Split word (blue peak)' },
  { query: 'west brooke steels', expectNameIncludes: 'Westbrooke Steels', label: 'Split word (west brooke)' },
  { query: 'manthanlogistics', expectNameIncludes: 'Manthan Logistics', label: 'Merged words (manthanlogistics)' },
  { query: 'everlinefoods', expectCIN: 'U91543WB1991PTC100411', label: 'Merged old name (everlinefoods)' },
  { query: 'lotus field chemicals', expectNameIncludes: 'Lotusfield Chemicals', label: 'Split word (lotus field)' },

  // Word order
  { query: 'Infra Bluepeak India', expectCIN: 'U26441RJ1988PLC100137', label: 'Different word order' },
  { query: 'Logistics Manthan', expectNameIncludes: 'Manthan Logistics', label: 'Reversed word order' },
  { query: 'Chemicals Vasundhra', expectNameIncludes: 'Vasundhra Chemicals', label: 'Reversed word order (Chemicals Vasundhra)' },
  { query: 'Foods Everline', expectCIN: 'U91543WB1991PTC100411', label: 'Reversed word order on old name' },

  // Partial names & abbreviations
  { query: 'Quillon', expectNameIncludes: 'Quillon', label: 'Partial single word' },
  { query: 'Vasundhra Chem', expectNameIncludes: 'Vasundhra Chemicals', label: 'Partial/abbreviated sector' },
  { query: 'Girnar Inf', expectNameIncludes: 'Girnar Infra', label: 'Partial prefix' },
  { query: 'Harbourly Soft', expectNameIncludes: 'Harbourly Software', label: 'Abbreviated Soft -> Software' },
  { query: 'BPI', expectNameIncludes: 'Bluepeak', expectType: 'abbreviation', label: 'Acronym match (BPI -> Bluepeak * India)' },

  // Substring anywhere inside the name or word
  { query: 'peak', expectNameIncludes: 'Bluepeak', label: 'Mid-word substring (peak -> Bluepeak)' },
  { query: 'field', expectNameIncludes: 'Lotusfield', label: 'Mid-word substring (field -> Lotusfield)' },
  { query: 'brooke', expectNameIncludes: 'Westbrooke', label: 'Mid-word substring (brooke -> Westbrooke)' },
  { query: 'dhara', expectNameIncludes: 'Jaldhara', label: 'Mid-word substring (dhara -> Jaldhara)' },
  { query: 'feild', expectNameIncludes: 'Lotusfield', label: 'Fuzzy mid-word substring (feild -> Lotusfield)' },
  { query: 'giri', expectNameIncludes: 'Devgiri', label: 'Mid-word substring (giri -> Devgiri/Nilgirica)' },
  { query: 'deep', expectNameIncludes: 'Yashodeep', label: 'Mid-word substring (deep -> Yashodeep)' },
  { query: 'Logistics', expectNameIncludes: 'Logistics', label: 'Middle word search (Logistics)' },

  // Company number (CIN) exact & partial
  { query: 'U91543WB1991PTC100411', expectCIN: 'U91543WB1991PTC100411', expectType: 'company_number_exact', label: 'Exact CIN' },
  { query: 'u91543wb1991ptc100411', expectCIN: 'U91543WB1991PTC100411', expectType: 'company_number_exact', label: 'Exact CIN (lowercase)' },
  { query: '100411', expectCIN: 'U91543WB1991PTC100411', expectType: 'company_number_partial', label: 'Partial CIN (trailing digits)' },
  { query: 'WB1991PTC', expectCIN: 'U91543WB1991PTC100411', expectType: 'company_number_partial', label: 'Partial CIN (middle segment)' },
  { query: 'U26441RJ', expectCIN: 'U26441RJ1988PLC100137', expectType: 'company_number_partial', label: 'Partial CIN (prefix)' },
];

let passed = 0;
let failed = 0;
const startAll = performance.now();

for (const tc of testCases) {
  const res = engine.search(tc.query, { limit: 10 });
  // Verify strict relevance order (rankTier descending, then score descending)
  for (let i = 1; i < res.results.length; i++) {
    const prev = res.results[i - 1];
    const curr = res.results[i];
    const okOrder =
      prev.rankTier > curr.rankTier ||
      (prev.rankTier === curr.rankTier && prev.score >= curr.score);
    assert(
      okOrder,
      `Results not sorted by relevance tier/score for "${tc.query}": [${prev.rankTier},${prev.score}] before [${curr.rankTier},${curr.score}]`
    );
  }

  let ok = res.results.length > 0;
  if (ok && tc.expectCIN) {
    ok = res.results.some(r => r.company.company_number === tc.expectCIN);
    if (ok && tc.expectType) {
      const hit = res.results.find(r => r.company.company_number === tc.expectCIN);
      ok = hit.matchType === tc.expectType;
    }
    if (ok && tc.expectField) {
      const hit = res.results.find(r => r.company.company_number === tc.expectCIN);
      ok = hit.matchedField === tc.expectField;
    }
  }
  if (ok && tc.expectNameIncludes) {
    ok = res.results.some(r =>
      r.company.name.toLowerCase().includes(tc.expectNameIncludes.toLowerCase()) ||
      (r.company.old_name && r.company.old_name.toLowerCase().includes(tc.expectNameIncludes.toLowerCase()))
    );
  }

  if (ok) {
    passed++;
    const top = res.results[0];
    console.log(`PASS | ${tc.label.padEnd(46)} | "${tc.query}" -> ${top.company.name} [${top.score}% | ${top.matchLabel}] (${res.totalMatches} hits)`);
  } else {
    failed++;
    const top = res.results[0];
    console.log(`FAIL | ${tc.label.padEnd(46)} | "${tc.query}" -> ${top ? `${top.company.name} (${top.company.company_number}, ${top.matchType}, ${top.score}%)` : 'NO RESULTS'}`);
  }
}

const totalMs = (performance.now() - startAll).toFixed(1);

// Dedicated InfraTech Solutions Private Limited test (from user's example)
const demoEngine = new CompanySearchEngine([
  {
    company_number: 'U72200KA2020PTC999999',
    name: 'InfraTech Solutions Private Limited',
    old_name: '',
    state: 'Karnataka',
    incorporated: '2020-01-01',
    status: 'Active',
    paid_up_capital_inr: 1000000,
    name_normalized: 'infratech solutions private limited',
    name_core: 'infratech solutions',
    name_compact: 'infratechsolutionsprivatelimited',
    name_core_compact: 'infratechsolutions',
    old_name_normalized: '',
    old_name_core: '',
    old_name_compact: '',
  },
], []);

console.log('\n--- InfraTech Example Verification ---');
for (const q of ['tech', 'infra', 'Infratehc', 'tehc', 'solutions', 'infra tech']) {
  const r = demoEngine.search(q);
  const ok = r.results.length === 1;
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} | "${q}" -> ${ok ? `${r.results[0].company.name} [${r.results[0].score}% | ${r.results[0].matchLabel}]` : 'NO MATCH'}`);
}

console.log(`\nSummary: ${passed} passed, ${failed} failed | Total time: ${totalMs}ms (avg ${(totalMs / testCases.length).toFixed(2)}ms/query)`);
process.exit(failed > 0 ? 1 : 0);
