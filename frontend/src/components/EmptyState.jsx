import { SearchX } from 'lucide-react';

export default function EmptyState({ hasFilters, onClearFilters }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50/50 px-5 py-10 text-center sm:py-12">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 shadow-card">
        <SearchX className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <h2 className="text-lg font-semibold text-slate-900">No companies found.</h2>
      <p className="mt-1.5 max-w-md text-sm text-slate-500">
        Try a different spelling, a shorter company name, or a company identification number.
      </p>
      {hasFilters && (
        <button
          type="button"
          onClick={onClearFilters}
          className="mt-4 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#1a3a5c] hover:text-[#1a3a5c] cursor-pointer"
        >
          Clear Filters
        </button>
      )}
    </div>
  );
}
