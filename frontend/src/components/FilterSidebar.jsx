import { PanelLeftClose, PanelLeftOpen, RotateCcw, X } from 'lucide-react';

export default function FilterSidebar({
  statuses = [],
  states = [],
  selectedStatus,
  selectedState,
  onStatusChange,
  onStateChange,
  onClearFilters,
  statusCounts = {},
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  const hasActiveFilters = selectedStatus !== 'ALL' || selectedState !== 'ALL';

  const filterBody = (
    <div className="flex flex-col gap-6">
      {/* Status filter */}
      <div>
        <h3 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Company Status
        </h3>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => onStatusChange('ALL')}
            className={`flex items-center justify-between rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors cursor-pointer ${
              selectedStatus === 'ALL'
                ? 'bg-[#eff6ff] text-[#1a3a5c]'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span>All Statuses</span>
          </button>
          {statuses.map((st) => {
            const active = selectedStatus === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => onStatusChange(st)}
                className={`flex items-center justify-between rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#eff6ff] text-[#1a3a5c]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span>{st}</span>
                {typeof statusCounts[st] === 'number' && (
                  <span
                    className={`font-mono text-[11px] ${
                      active ? 'text-[#1a3a5c]' : 'text-slate-400'
                    }`}
                  >
                    {statusCounts[st]}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* State filter */}
      <div>
        <label
          htmlFor="filter-state-select"
          className="mb-2.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
        >
          State
        </label>
        <select
          id="filter-state-select"
          value={selectedState}
          onChange={(e) => onStateChange(e.target.value)}
          className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-[13px] font-medium text-slate-700 transition-colors hover:border-[#1a3a5c] focus:border-[#1a3a5c] focus:bg-white focus:outline-none cursor-pointer"
        >
          <option value="ALL">All States</option>
          {states.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {/* Clear Filters */}
      <button
        type="button"
        onClick={onClearFilters}
        disabled={!hasActiveFilters}
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-[13px] font-semibold text-slate-700 transition-colors hover:border-[#1a3a5c] hover:text-[#1a3a5c] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Clear Filters
      </button>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        aria-label="Search filters"
        className={`hidden shrink-0 border-r border-slate-200 bg-white transition-all duration-200 lg:block ${
          collapsed ? 'w-[60px]' : 'w-[260px]'
        }`}
      >
        <div className="sticky top-[68px] max-h-[calc(100vh-68px)] overflow-y-auto p-4">
          <div className={`mb-4 flex items-center ${collapsed ? 'justify-center' : 'justify-between'}`}>
            {!collapsed && (
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Filters
              </span>
            )}
            <button
              type="button"
              onClick={onToggleCollapse}
              title={collapsed ? 'Expand filters' : 'Collapse filters'}
              aria-label={collapsed ? 'Expand filters' : 'Collapse filters'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-[#1a3a5c] hover:text-[#1a3a5c] cursor-pointer"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          {!collapsed && filterBody}
        </div>
      </aside>

      {/* Mobile / Tablet drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-full max-w-[300px] flex-col border-r border-slate-200 bg-white p-5 shadow-xl">
            <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-sm font-semibold text-slate-900">Filters</span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close filters"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-[#1a3a5c] hover:text-[#1a3a5c] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto">{filterBody}</div>
          </aside>
        </div>
      )}
    </>
  );
}
