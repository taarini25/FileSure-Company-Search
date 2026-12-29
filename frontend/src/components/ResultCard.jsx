import { ArrowRight, History, MapPin, Calendar, IndianRupee } from 'lucide-react';
import { formatCompactINR, formatDate, getStatusBadgeClasses } from '../utils/format';

export default function ResultCard({ result, onSelect }) {
  const { company, score, matchLabel, matchDetail, matchedField } = result;
  const isBrowseMode = typeof score !== 'number';

  return (
    <button
      type="button"
      onClick={() => onSelect(company.company_number)}
      className="group flex w-full min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-4 text-left shadow-card transition-all hover:border-[#1a3a5c]/40 hover:shadow-elevated sm:p-5 cursor-pointer"
    >
      <div className="flex w-full min-w-0 items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="wrap-anywhere text-[15px] font-semibold tracking-tight text-slate-900 transition-colors group-hover:text-[#1a3a5c] sm:text-[16px]">
            {company.name}
          </h3>
          {company.old_name && (
            <p className="mt-1 inline-flex min-w-0 items-start gap-1.5 text-[13px] text-slate-500">
              <History className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="wrap-anywhere">
                Formerly <span className="font-medium text-slate-700">{company.old_name}</span>
              </span>
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!isBrowseMode && (
            <span
              className="rounded-lg border border-[#dbeafe] bg-[#eff6ff] px-2.5 py-1 font-mono text-xs font-semibold text-[#1a3a5c]"
              title="Similarity score"
            >
              {score}%
            </span>
          )}
          <ArrowRight
            className="h-4 w-4 text-slate-300 transition-all group-hover:translate-x-0.5 group-hover:text-[#1a3a5c]"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Restrained badges */}
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
            company.status
          )}`}
        >
          {company.status}
        </span>

        {!isBrowseMode && matchLabel && (
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
              matchedField === 'old_name'
                ? 'border-[#1a3a5c]/25 bg-[#1a3a5c]/5 text-[#1a3a5c]'
                : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            {matchLabel}
          </span>
        )}
      </div>

      {/* Metadata row */}
      <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
        <span className="break-all font-mono font-medium text-slate-700">
          {company.company_number}
        </span>
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          {company.state}
        </span>
        <span className="inline-flex items-center gap-1">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          {formatDate(company.incorporated)}
        </span>
        <span className="inline-flex items-center gap-1 font-mono">
          <IndianRupee className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
          {formatCompactINR(company.paid_up_capital_inr).replace('₹', '')}
        </span>
      </div>

      {!isBrowseMode && matchDetail && (
        <p className="wrap-anywhere mt-2 text-xs text-slate-400">{matchDetail}</p>
      )}
    </button>
  );
}
