import { ChevronLeft, ChevronRight } from 'lucide-react';

function buildPageNumbers(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = new Set([1, total, current, current - 1, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const result = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      result.push('ellipsis-' + sorted[i]);
    }
    result.push(sorted[i]);
  }
  return result;
}

export default function Pagination({ page, totalPages, totalItems, pageSize, onPageChange }) {
  if (totalItems === 0 || totalPages <= 1) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);
  const items = buildPageNumbers(page, totalPages);

  return (
    <nav
      aria-label="Search results pagination"
      className="mt-6 flex flex-col items-center justify-between gap-4 border-t border-slate-200 pt-5 sm:flex-row"
    >
      <p className="font-mono text-xs text-slate-500">
        Showing <span className="font-semibold text-slate-700">{start}–{end}</span> of{' '}
        <span className="font-semibold text-slate-700">{totalItems.toLocaleString('en-IN')}</span>
      </p>

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-[#1a3a5c] hover:text-[#1a3a5c] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Previous
        </button>

        {items.map((item) =>
          typeof item === 'string' ? (
            <span
              key={item}
              className="flex h-9 w-8 items-center justify-center text-xs text-slate-400 select-none"
              aria-hidden="true"
            >
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={item === page ? 'page' : undefined}
              className={`inline-flex h-9 min-w-[36px] items-center justify-center rounded-lg border px-2.5 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                item === page
                  ? 'border-[#1a3a5c] bg-[#1a3a5c] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-[#1a3a5c] hover:text-[#1a3a5c]'
              }`}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-[#1a3a5c] hover:text-[#1a3a5c] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
