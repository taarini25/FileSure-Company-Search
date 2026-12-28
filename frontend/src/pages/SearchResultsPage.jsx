import { useEffect, useState } from 'react';
import { Loader2, AlertCircle, SlidersHorizontal, RotateCcw, ChevronDown } from 'lucide-react';
import { searchCompanies, listCompanies } from '../api';
import SearchBar from '../components/SearchBar';
import SearchHeader from '../components/SearchHeader';
import FilterSidebar from '../components/FilterSidebar';
import ResultCard from '../components/ResultCard';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';

const PAGE_SIZE = 25;

export default function SearchResultsPage({
  query,
  field,
  status,
  stateFilter,
  page = 1,
  filters,
  stats,
  onUpdateParams,
  onSelectCompany,
  onResetHome,
}) {
  const [draftQuery, setDraftQuery] = useState(query);
  const [draftField, setDraftField] = useState(field);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [elapsedMs, setElapsedMs] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [inlineFiltersOpen, setInlineFiltersOpen] = useState(false);

  // Sync draft inputs when URL query/field changes
  useEffect(() => {
    setDraftQuery(query);
    setDraftField(field);
  }, [query, field]);

  // Execute search or browse via API client
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    const trimmed = query.trim();
    const request = trimmed
      ? searchCompanies({
          query: trimmed,
          match: field,
          status,
          state: stateFilter,
          page,
          limit: PAGE_SIZE,
        })
      : listCompanies({
          status,
          state: stateFilter,
          page,
          limit: PAGE_SIZE,
        });

    const start = performance.now();
    request
      .then((data) => {
        if (!active) return;
        if (trimmed) {
          setResults(data.results || []);
          const total = data.totalMatches ?? (data.results ? data.results.length : 0);
          setTotalMatches(total);
          setTotalPages(data.totalPages ?? Math.max(1, Math.ceil(total / PAGE_SIZE)));
          setElapsedMs(typeof data.elapsedMs === 'number' ? data.elapsedMs : performance.now() - start);
        } else {
          const browseResults = (data.companies || []).map((company) => ({ company }));
          setResults(browseResults);
          const total = data.total ?? browseResults.length;
          setTotalMatches(total);
          setTotalPages(data.totalPages ?? Math.max(1, Math.ceil(total / PAGE_SIZE)));
          setElapsedMs(performance.now() - start);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load search results.');
        setResults([]);
        setTotalMatches(0);
        setTotalPages(1);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [query, field, status, stateFilter, page]);

  const handleSubmit = () => {
    const trimmed = draftQuery.trim();
    if (!trimmed) {
      onResetHome();
      return;
    }
    onUpdateParams({
      query: trimmed,
      field: draftField,
      status,
      state: stateFilter,
    });
  };

  const handleDraftChange = (nextVal) => {
    setDraftQuery(nextVal);
    if (!nextVal.trim()) {
      onResetHome();
    }
  };

  const handleClearFilters = () => {
    onUpdateParams({
      query,
      field: 'ALL',
      status: 'ALL',
      state: 'ALL',
    });
  };

  const hasFilters = status !== 'ALL' || stateFilter !== 'ALL' || field !== 'ALL';
  const filterCount = (status !== 'ALL' ? 1 : 0) + (stateFilter !== 'ALL' ? 1 : 0);

  return (
    <div className="flex flex-1">
      <FilterSidebar
        statuses={filters.statuses}
        states={filters.states}
        selectedStatus={status}
        selectedState={stateFilter}
        statusCounts={stats?.statusCounts || {}}
        onStatusChange={(nextStatus) =>
          onUpdateParams({ query, field, status: nextStatus, state: stateFilter })
        }
        onStateChange={(nextState) =>
          onUpdateParams({ query, field, status, state: nextState })
        }
        onClearFilters={handleClearFilters}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileFiltersOpen}
        onCloseMobile={() => setMobileFiltersOpen(false)}
      />

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[960px]">
          {/* Compact Search Pill */}
          <div>
            <SearchBar
              value={draftQuery}
              onChange={handleDraftChange}
              field={draftField}
              onFieldChange={(nextField) => {
                setDraftField(nextField);
                if (query.trim()) {
                  onUpdateParams({
                    query,
                    field: nextField,
                    status,
                    state: stateFilter,
                  });
                }
              }}
              onSubmit={handleSubmit}
              size="md"
            />
          </div>

          {/* Filters row occupying the exact same slot where Try sits on the landing page */}
          <div className="mt-4 mb-5">
            <div className="flex min-h-[34px] flex-wrap items-center justify-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setInlineFiltersOpen((prev) => !prev)}
                className={`inline-flex h-8 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors cursor-pointer ${
                  inlineFiltersOpen || filterCount > 0
                    ? 'border-[#1a3a5c]/30 bg-[#eff6ff] text-[#1a3a5c]'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-[#1a3a5c]/40 hover:text-[#1a3a5c]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Filters
                {filterCount > 0 && (
                  <span className="rounded-full bg-[#1a3a5c] px-1.5 py-0.5 font-mono text-[10px] leading-none text-white">
                    {filterCount}
                  </span>
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${inlineFiltersOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
              {filterCount > 0 && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:border-[#1a3a5c]/40 hover:text-[#1a3a5c] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Clear Filters
                </button>
              )}
            </div>

            {inlineFiltersOpen && (
              <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 shadow-card">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                  <div>
                    <label
                      htmlFor="results-filter-status"
                      className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                    >
                      Company Status
                    </label>
                    <div className="relative">
                      <select
                        id="results-filter-status"
                        value={status}
                        onChange={(e) =>
                          onUpdateParams({
                            query,
                            field,
                            status: e.target.value,
                            state: stateFilter,
                          })
                        }
                        className="khoj-field-select h-10 w-full cursor-pointer rounded-xl border border-slate-200 bg-white pr-9 pl-3.5 text-sm font-medium text-slate-700 hover:border-[#1a3a5c] focus:border-[#1a3a5c]"
                      >
                        <option value="ALL">All Statuses</option>
                        {filters.statuses.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="results-filter-state"
                      className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                    >
                      State
                    </label>
                    <div className="relative">
                      <select
                        id="results-filter-state"
                        value={stateFilter}
                        onChange={(e) =>
                          onUpdateParams({
                            query,
                            field,
                            status,
                            state: e.target.value,
                          })
                        }
                        className="khoj-field-select h-10 w-full cursor-pointer rounded-xl border border-slate-200 bg-white pr-9 pl-3.5 text-sm font-medium text-slate-700 hover:border-[#1a3a5c] focus:border-[#1a3a5c]"
                      >
                        <option value="ALL">All States</option>
                        {filters.states.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    disabled={!hasFilters}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:border-[#1a3a5c] hover:text-[#1a3a5c] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear Filters
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Search Header */}
          <SearchHeader
            query={query.trim()}
            totalMatches={totalMatches}
            elapsedMs={elapsedMs}
            selectedStatus={status}
            selectedState={stateFilter}
            selectedField={field}
            onClearStatus={() =>
              onUpdateParams({ query, field, status: 'ALL', state: stateFilter })
            }
            onClearState={() =>
              onUpdateParams({ query, field, status, state: 'ALL' })
            }
            onClearField={() =>
              onUpdateParams({ query, field: 'ALL', status, state: stateFilter })
            }
            onOpenMobileFilters={() => setMobileFiltersOpen(true)}
            onToggleDesktopFilters={() => setSidebarCollapsed(false)}
            sidebarCollapsed={sidebarCollapsed}
          />

          {/* Results Area */}
          {loading ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin text-[#1a3a5c]" />
              <p className="mt-3 text-sm font-medium">Searching registry…</p>
            </div>
          ) : error ? (
            <div className="flex items-start gap-3 rounded-xl border border-slate-300 bg-slate-50 p-5 text-sm text-slate-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#1a3a5c]" />
              <div>
                <p className="font-semibold text-slate-900">Unable to complete search</p>
                <p className="mt-1 text-slate-500">{error}</p>
              </div>
            </div>
          ) : results.length === 0 ? (
            <EmptyState hasFilters={hasFilters} onClearFilters={handleClearFilters} />
          ) : (
            <div className="flex flex-col gap-3 pb-12">
              {results.map((item) => (
                <ResultCard
                  key={item.company.company_number}
                  result={item}
                  onSelect={onSelectCompany}
                />
              ))}
              <Pagination
                page={page}
                totalPages={totalPages}
                totalItems={totalMatches}
                pageSize={PAGE_SIZE}
                onPageChange={(nextPage) =>
                  onUpdateParams({
                    query,
                    field,
                    status,
                    state: stateFilter,
                    page: nextPage,
                  })
                }
              />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
