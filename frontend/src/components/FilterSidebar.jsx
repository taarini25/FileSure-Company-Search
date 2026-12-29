import { useEffect } from 'react';
import { PanelLeftClose, RotateCcw, X, ChevronDown } from 'lucide-react';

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

  // Lock background page scroll across iOS Safari, Android, Chrome, Edge & close on Escape
  useEffect(() => {
    if (!mobileOpen) return;
    const scrollY = window.scrollY;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyPosition = document.body.style.position;
    const prevBodyTop = document.body.style.top;
    const prevBodyLeft = document.body.style.left;
    const prevBodyRight = document.body.style.right;
    const prevBodyWidth = document.body.style.width;

    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.position = prevBodyPosition;
      document.body.style.top = prevBodyTop;
      document.body.style.left = prevBodyLeft;
      document.body.style.right = prevBodyRight;
      document.body.style.width = prevBodyWidth;
      window.removeEventListener('keydown', onKeyDown);
      window.scrollTo(0, scrollY);
    };
  }, [mobileOpen, onCloseMobile]);

  const filterBody = (
    <div className="flex flex-col gap-5">
      {/* Status filter */}
      <div>
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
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

      {/* State filter (uniform custom chevron, 16px on mobile to prevent iOS zoom) */}
      <div>
        <label
          htmlFor="filter-state-select"
          className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
        >
          State
        </label>
        <div className="relative">
          <select
            id="filter-state-select"
            value={selectedState}
            onChange={(e) => onStateChange(e.target.value)}
            className="khoj-field-select h-10 w-full cursor-pointer rounded-lg border border-slate-200 bg-slate-50 pr-9 pl-3 text-base font-medium text-slate-700 transition-colors hover:border-[#1a3a5c] focus:border-[#1a3a5c] focus:bg-white sm:text-[13px]"
          >
            <option value="ALL">All States</option>
            {states.map((st) => (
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

      {/* Clear Filters */}
      <button
        type="button"
        onClick={onClearFilters}
        disabled={!hasActiveFilters}
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-[13px] font-semibold text-slate-700 transition-colors hover:border-[#1a3a5c] hover:text-[#1a3a5c] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        Clear Filters
      </button>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar — hidden completely when collapsed */}
      {!collapsed && (
        <aside
          aria-label="Search filters"
          className="hidden w-[252px] shrink-0 lg:block"
        >
          <div className="sticky top-[88px] rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Filters
              </span>
              <button
                type="button"
                onClick={onToggleCollapse}
                title="Hide filters"
                aria-label="Hide filters"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-[#1a3a5c] hover:text-[#1a3a5c] cursor-pointer"
              >
                <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            {filterBody}
          </div>
        </aside>
      )}

      {/* Mobile / Tablet slide-out drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] touch-none"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Search filters drawer"
            className="relative z-10 flex h-full w-full max-w-[300px] flex-col border-r border-slate-200 bg-white p-5 shadow-xl overscroll-contain"
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-sm font-semibold text-slate-900">Filters</span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close filters"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-[#1a3a5c] hover:text-[#1a3a5c] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain pr-0.5">
              {filterBody}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
