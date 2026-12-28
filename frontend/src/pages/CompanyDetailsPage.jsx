import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Check,
  History,
  Building2,
  MapPin,
  Calendar,
  IndianRupee,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { getCompanyByCIN } from '../api';
import { formatINR, formatDate, getStatusBadgeClasses } from '../utils/format';

export default function CompanyDetailsPage({ cin, onBack, onSelectCompany }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setCopied(false);

    getCompanyByCIN(cin)
      .then((payload) => {
        if (active) setData(payload);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Company record not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [cin]);

  const handleCopyCIN = async () => {
    if (!data?.company?.company_number) return;
    try {
      await navigator.clipboard.writeText(data.company.company_number);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <main className="mx-auto w-full max-w-[960px] flex-1 px-4 py-8 sm:px-6">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#1a3a5c] hover:text-[#1a3a5c] cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Search
      </button>

      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-24 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin text-[#1a3a5c]" />
          <p className="mt-3 text-sm font-medium">Loading company details…</p>
        </div>
      ) : error || !data?.company ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center">
          <AlertCircle className="mx-auto h-6 w-6 text-slate-400" />
          <h1 className="mt-3 text-lg font-semibold text-slate-900">Company not found</h1>
          <p className="mt-1 text-sm text-slate-500">
            {error || `No record matches CIN "${cin}".`}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-6 pb-16">
          {/* Header Identity Card */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold ${getStatusBadgeClasses(
                  data.company.status
                )}`}
              >
                {data.company.status}
              </span>
              {data.company.review_flag && (
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 text-xs font-medium text-slate-600">
                  Registry review flag
                </span>
              )}
            </div>

            <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {data.company.name}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <code className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-sm font-medium text-slate-700">
                {data.company.company_number}
              </code>
              <button
                type="button"
                onClick={handleCopyCIN}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-[#1a3a5c] hover:text-[#1a3a5c] cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#1a3a5c]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy CIN'}
              </button>
            </div>
          </section>

          {/* Core Details Grid */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Status', value: data.company.status, icon: Building2 },
              { label: 'Registered State', value: data.company.state, icon: MapPin },
              { label: 'Incorporated On', value: formatDate(data.company.incorporated), icon: Calendar },
              {
                label: 'Paid-up Capital',
                value: formatINR(data.company.paid_up_capital_inr),
                icon: IndianRupee,
                mono: true,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-card"
                >
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {item.label}
                  </div>
                  <p
                    className={`mt-2.5 text-[15px] font-semibold text-slate-900 ${
                      item.mono ? 'font-mono' : ''
                    }`}
                  >
                    {item.value}
                  </p>
                </div>
              );
            })}
          </section>

          {/* Previous Registered Names */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#1a3a5c]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">Previous Registered Names</h2>
            </div>

            {data.previousNames.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No previous names recorded for this company.
              </p>
            ) : (
              <div className="mt-4 flex flex-col gap-3">
                {data.previousNames.map((pn) => {
                  const matchingCINs = pn.matching_current_company_numbers
                    ? pn.matching_current_company_numbers.split('|').filter(Boolean)
                    : [];
                  return (
                    <div
                      key={`${pn.company_number}-${pn.old_name}`}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                    >
                      <p className="text-sm font-semibold text-slate-900">{pn.old_name}</p>
                      <p className="mt-1 font-mono text-xs text-slate-500">
                        Normalized: {pn.old_name_normalized}
                      </p>

                      {(pn.shared_by_multiple_companies || pn.matches_other_current_name) && (
                        <div className="mt-3 flex flex-col gap-1.5 border-t border-slate-200 pt-2.5 text-xs text-slate-600">
                          {pn.shared_by_multiple_companies && (
                            <p>
                              Note: This previous name is shared by {pn.shared_company_count}{' '}
                              companies in the registry.
                            </p>
                          )}
                          {matchingCINs.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2">
                              <span>Also matches current company:</span>
                              {matchingCINs.map((matchCin) => (
                                <button
                                  key={matchCin}
                                  type="button"
                                  onClick={() => onSelectCompany(matchCin)}
                                  className="rounded-md border border-[#dbeafe] bg-[#eff6ff] px-2 py-0.5 font-mono text-[11px] font-medium text-[#1a3a5c] hover:bg-[#dbeafe]/70 cursor-pointer"
                                >
                                  {matchCin}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Registry Review & Search Index Metadata */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <h2 className="text-base font-semibold text-slate-900">Search Index &amp; Data Notes</h2>
            <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Normalized Name
                </dt>
                <dd className="mt-1 font-mono text-xs text-slate-700">
                  {data.company.name_normalized}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Core Name
                </dt>
                <dd className="mt-1 font-mono text-xs text-slate-700">{data.company.name_core}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Compact Key
                </dt>
                <dd className="mt-1 break-all font-mono text-xs text-slate-700">
                  {data.company.name_compact}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Duplicate Name Count
                </dt>
                <dd className="mt-1 font-mono text-xs text-slate-700">
                  {data.company.duplicate_name_count}
                </dd>
              </div>
              {data.company.review_notes && (
                <div className="sm:col-span-2">
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Review Notes
                  </dt>
                  <dd className="mt-1 font-mono text-xs text-slate-600">
                    {data.company.review_notes}
                  </dd>
                </div>
              )}
            </dl>
          </section>
        </div>
      )}
    </main>
  );
}
