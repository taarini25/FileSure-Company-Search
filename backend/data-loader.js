/*
 * Loads the cleaned CSV database and initializes the in-memory CompanySearchEngine.
 */
'use strict';

const config = require('./config');
const { readCSVObjects } = require('../database/scripts/csv-utils');
const CompanySearchEngine = require('./search-engine');

const NUMERIC_FIELDS = ['paid_up_capital_inr', 'duplicate_name_count', 'shared_company_count'];
const BOOLEAN_FIELDS = [
  'has_old_name',
  'duplicate_name_flag',
  'old_name_collision_flag',
  'review_flag',
  'shared_by_multiple_companies',
  'matches_other_current_name',
];

function loadDatabase() {
  const companies = readCSVObjects(config.COMPANIES_CSV, {
    numericFields: NUMERIC_FIELDS,
    booleanFields: BOOLEAN_FIELDS,
  });

  const previousNames = readCSVObjects(config.PREVIOUS_NAMES_CSV, {
    numericFields: NUMERIC_FIELDS,
    booleanFields: BOOLEAN_FIELDS,
  });

  const byCIN = new Map(companies.map(c => [c.company_number, c]));
  const previousByCIN = new Map();
  for (const pn of previousNames) {
    if (!previousByCIN.has(pn.company_number)) previousByCIN.set(pn.company_number, []);
    previousByCIN.get(pn.company_number).push(pn);
  }

  const statuses = [...new Set(companies.map(c => c.status))].sort();
  const states = [...new Set(companies.map(c => c.state))].sort();

  const stats = {
    totalCompanies: companies.length,
    withPreviousNames: previousByCIN.size,
    totalPreviousNameLinks: previousNames.length,
    reviewFlaggedCount: companies.filter(c => c.review_flag).length,
    activeCount: companies.filter(c => c.status === 'Active').length,
    statusCounts: companies.reduce((acc, c) => {
      acc[c.status] = (acc[c.status] || 0) + 1;
      return acc;
    }, {}),
    stateCounts: companies.reduce((acc, c) => {
      acc[c.state] = (acc[c.state] || 0) + 1;
      return acc;
    }, {}),
  };

  const engine = new CompanySearchEngine(companies, previousNames);

  return {
    companies,
    previousNames,
    byCIN,
    previousByCIN,
    statuses,
    states,
    stats,
    engine,
  };
}

module.exports = { loadDatabase };
