import { useEffect, useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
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
        setError(err.message || 'Unable to load search results. Please check your connection.');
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

  return (
    <main className="khoj-container flex-1 py-5 sm:py-6">
      <div className="flex min-w-0 items-start gap-6">
        {/* Single Filter Control: desktop sidebar / mobile & tablet slide-out drawer */}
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

        {/* Main Results Column */}
        <div className="min-w-0 flex-1">
          <div className="mb-4">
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

          {loading ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-14 text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin text-[#1a3a5c]" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium">Searching registry…</p>
            </div>
          ) : error ? (
            <div className="flex items-start gap-3 rounded-xl border border-slate-300 bg-slate-50 p-5 text-sm text-slate-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#1a3a5c]" aria-hidden="true" />
              <div>
                <p className="font-semibold text-slate-900">Unable to complete search</p>
                <p className="mt-1 text-slate-500">{error}</p>
              </div>
            </div>
          ) : results.length === 0 ? (
            <EmptyState hasFilters={hasFilters} onClearFilters={handleClearFilters} />
          ) : (
            <div className="flex flex-col gap-3 pb-8">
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
      </div>
    </main>
  );
}
