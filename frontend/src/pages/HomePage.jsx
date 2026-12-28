import { useState } from 'react';
import { Building2, CheckCircle2, History, MapPin } from 'lucide-react';
import SearchBar from '../components/SearchBar';

const EXAMPLE_QUERIES = [
  { label: 'Bluepeka Infra', query: 'Bluepeka Infra', field: 'ALL' },
  { label: 'Everline Foods Pvt Ltd', query: 'Everline Foods Pvt Ltd', field: 'previous' },
  { label: 'manthanlogistics', query: 'manthanlogistics', field: 'ALL' },
  { label: 'field', query: 'field', field: 'current' },
  { label: '100411', query: '100411', field: 'cin' },
];

export default function HomePage({ stats, onSearch }) {
  const [query, setQuery] = useState('');
  const [field, setField] = useState('ALL');

  const handleSubmit = () => {
    onSearch({ query: query.trim(), field, status: 'ALL', state: 'ALL' });
  };

  const statCards = [
    {
      label: 'Total Companies',
      value: stats ? stats.totalCompanies.toLocaleString('en-IN') : '—',
      icon: Building2,
    },
    {
      label: 'Active Entities',
      value: stats ? stats.activeCount.toLocaleString('en-IN') : '—',
      icon: CheckCircle2,
    },
    {
      label: 'Previous Names Linked',
      value: stats ? stats.totalPreviousNameLinks.toLocaleString('en-IN') : '—',
      icon: History,
    },
    {
      label: 'States Covered',
      value: stats ? Object.keys(stats.stateCounts || {}).length : '—',
      icon: MapPin,
    },
  ];

  return (
    <main className="flex-1">
      {/* Hero & full-container search */}
      <section className="khoj-container pt-14 pb-12 sm:pt-20 sm:pb-16">
        <div className="text-center">
          <span className="inline-flex items-center rounded-full border border-[#dbeafe] bg-[#eff6ff] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#1a3a5c]">
            Corporate Registry
          </span>

          <h1 className="mt-6 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
            Find the right company,
            <br className="hidden sm:block" /> even with imperfect names.
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-slate-500 sm:text-base">
            Khoj searches registered corporate records across spelling mistakes, swapped characters,
            missing spaces, partial substrings, previous names, and CIN numbers.
          </p>
        </div>

        {/* Search Pill aligned flush to shared container edges */}
        <div className="mt-10 w-full text-left">
          <SearchBar
            value={query}
            onChange={setQuery}
            field={field}
            onFieldChange={setField}
            onSubmit={handleSubmit}
            size="lg"
          />

          {/* Try row (same fixed-height slot where Filters appears after searching) */}
          <div className="mt-4 flex min-h-[34px] flex-wrap items-center justify-center gap-2 text-xs">
            <span className="text-slate-400">Try:</span>
            {EXAMPLE_QUERIES.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() =>
                  onSearch({
                    query: item.query,
                    field: item.field,
                    status: 'ALL',
                    state: 'ALL',
                  })
                }
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-medium text-slate-600 transition-colors hover:border-[#1a3a5c]/40 hover:bg-[#eff6ff] hover:text-[#1a3a5c] cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Summary metrics row */}
      <section className="khoj-container pb-20">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {card.label}
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#eff6ff] text-[#1a3a5c]">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-3 font-mono text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">
                  {card.value}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
