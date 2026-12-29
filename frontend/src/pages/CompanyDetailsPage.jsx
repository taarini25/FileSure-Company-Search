import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Check,
  History,
  MapPin,
  Calendar,
  IndianRupee,
  Loader2,
  AlertCircle,
  WifiOff,
  RotateCcw,
} from 'lucide-react';
import { getCompanyByCIN } from '../api';
import { formatINR, formatDate, getStatusBadgeClasses } from '../utils/format';

export default function CompanyDetailsPage({ cin, onBack, onSelectCompany }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null); // { isNotFound: boolean, message: string }
  const [copied, setCopied] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorState(null);
    setCopied(false);

    getCompanyByCIN(cin)
      .then((payload) => {
        if (active) setData(payload);
      })
      .catch((err) => {
        if (!active) return;
        const isNotFound = err && err.status === 404;
        setErrorState({
          isNotFound,
          message: isNotFound
            ? `No record matches CIN "${cin}".`
            : 'Unable to load company. Please check your connection.',
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [cin, retryCount]);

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
    <main className="khoj-container flex-1 py-6">
      <button
        type="button"
        onClick={onBack}
        className="mb-5 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#1a3a5c] hover:text-[#1a3a5c] cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to Search
      </button>

      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin text-[#1a3a5c]" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium">Loading company details…</p>
        </div>
      ) : errorState ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-8 text-center sm:p-10">
          {errorState.isNotFound ? (
            <>
              <AlertCircle className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
              <h1 className="mt-3 text-lg font-semibold text-slate-900">Company not found</h1>
              <p className="wrap-anywhere mt-1 text-sm text-slate-500">{errorState.message}</p>
            </>
          ) : (
            <>
              <WifiOff className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
              <h1 className="mt-3 text-lg font-semibold text-slate-900">
                Unable to load company. Please check your connection.
              </h1>
              <button
                type="button"
                onClick={() => setRetryCount((c) => c + 1)}
                className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#1a3a5c] hover:text-[#1a3a5c] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </>
          )}
        </div>
      ) : !data?.company ? null : (
        <div className="flex flex-col gap-4 pb-8">
          {/* Header Identity Card */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-7">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold ${getStatusBadgeClasses(
                  data.company.status
                )}`}
              >
                {data.company.status}
              </span>
            </div>

            <h1 className="wrap-anywhere mt-3.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {data.company.name}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <code className="break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-sm font-medium text-slate-700">
                {data.company.company_number}
              </code>
              <button
                type="button"
                onClick={handleCopyCIN}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-[#1a3a5c] hover:text-[#1a3a5c] cursor-pointer"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#1a3a5c]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copied ? 'Copied' : 'Copy CIN'}
              </button>
            </div>
          </section>

          {/* Consolidated Key Details Card (State, Incorporation Date, Paid-up Capital) */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-card">
            <dl className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="p-5 sm:p-6">
                <dt className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Registered State
                </dt>
                <dd className="mt-2 text-[15px] font-semibold text-slate-900">
                  {data.company.state}
                </dd>
              </div>
              <div className="p-5 sm:p-6">
                <dt className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Incorporated On
                </dt>
                <dd className="mt-2 text-[15px] font-semibold text-slate-900">
                  {formatDate(data.company.incorporated)}
                </dd>
              </div>
              <div className="p-5 sm:p-6">
                <dt className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <IndianRupee className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Paid-up Capital
                </dt>
                <dd className="mt-2 font-mono text-[15px] font-semibold text-slate-900">
                  {formatINR(data.company.paid_up_capital_inr)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Previous Registered Names */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#1a3a5c]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">Previous Registered Names</h2>
            </div>

            {data.previousNames.length === 0 ? (
              <p className="mt-2.5 text-sm text-slate-500">
                No previous names recorded for this company.
              </p>
            ) : (
              <div className="mt-3.5 flex flex-col gap-2.5">
                {data.previousNames.map((pn) => {
                  const matchingCINs = pn.matching_current_company_numbers
                    ? pn.matching_current_company_numbers.split('|').filter(Boolean)
                    : [];
                  return (
                    <div
                      key={`${pn.company_number}-${pn.old_name}`}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                    >
                      <p className="wrap-anywhere text-sm font-semibold text-slate-900">
                        {pn.old_name}
                      </p>

                      {(pn.shared_by_multiple_companies || pn.matches_other_current_name) && (
                        <div className="mt-2.5 flex flex-col gap-1.5 border-t border-slate-200 pt-2.5 text-xs text-slate-600">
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
        </div>
      )}
    </main>
  );
}
