import { SlidersHorizontal, Clock, X } from 'lucide-react';
import { FIELD_OPTIONS } from '../utils/format';

export default function SearchHeader({
  query,
  totalMatches,
  elapsedMs,
  selectedStatus,
  selectedState,
  selectedField,
  onClearStatus,
  onClearState,
  onClearField,
  onOpenMobileFilters,
  onToggleDesktopFilters,
  sidebarCollapsed,
}) {
  const fieldLabel = FIELD_OPTIONS.find((f) => f.value === selectedField)?.label;
  const activeCount =
    (selectedStatus !== 'ALL' ? 1 : 0) +
    (selectedState !== 'ALL' ? 1 : 0) +
    (selectedField !== 'ALL' ? 1 : 0);

  return (
    <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 sm:px-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h1 className="wrap-anywhere min-w-0 text-base font-semibold text-slate-900 sm:text-lg">
              {query ? (
                <>
                  Results for <span className="text-[#1a3a5c]">“{query}”</span>
                </>
              ) : (
                'All Registered Companies'
              )}
            </h1>
            <span className="shrink-0 font-mono text-xs font-medium text-slate-500">
              {totalMatches.toLocaleString('en-IN')}{' '}
              {totalMatches === 1 ? 'company' : 'companies'}
            </span>
          </div>

          {typeof elapsedMs === 'number' && (
            <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              Executed in {elapsedMs.toFixed(1)} ms
            </p>
          )}
        </div>

        {/* Single Filter toggle trigger (mobile/tablet drawer OR desktop when sidebar is hidden) */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenMobileFilters}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:border-[#1a3a5c] hover:text-[#1a3a5c] lg:hidden cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Filters
            {activeCount > 0 && (
              <span className="rounded-full bg-[#1a3a5c] px-1.5 py-0.5 font-mono text-[10px] leading-none text-white">
                {activeCount}
              </span>
            )}
          </button>

          {sidebarCollapsed && (
            <button
              type="button"
              onClick={onToggleDesktopFilters}
              className="hidden h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:border-[#1a3a5c] hover:text-[#1a3a5c] lg:inline-flex cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Show Filters
              {activeCount > 0 && (
                <span className="rounded-full bg-[#1a3a5c] px-1.5 py-0.5 font-mono text-[10px] leading-none text-white">
                  {activeCount}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Active filter pills */}
      {activeCount > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-3">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Active:
          </span>
          {selectedField !== 'ALL' && (
            <button
              type="button"
              onClick={onClearField}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#dbeafe] bg-[#eff6ff] px-2.5 py-1 text-xs font-medium text-[#1a3a5c] hover:bg-[#dbeafe]/60 cursor-pointer"
            >
              Field: {fieldLabel}
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {selectedStatus !== 'ALL' && (
            <button
              type="button"
              onClick={onClearStatus}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#dbeafe] bg-[#eff6ff] px-2.5 py-1 text-xs font-medium text-[#1a3a5c] hover:bg-[#dbeafe]/60 cursor-pointer"
            >
              Status: {selectedStatus}
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {selectedState !== 'ALL' && (
            <button
              type="button"
              onClick={onClearState}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#dbeafe] bg-[#eff6ff] px-2.5 py-1 text-xs font-medium text-[#1a3a5c] hover:bg-[#dbeafe]/60 cursor-pointer"
            >
              State: {selectedState}
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
