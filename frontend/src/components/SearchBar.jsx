import { Search, X, ChevronDown } from 'lucide-react';
import { FIELD_OPTIONS } from '../utils/format';

export default function SearchBar({
  value,
  onChange,
  field,
  onFieldChange,
  onSubmit,
  size = 'lg',
  placeholder,
}) {
  const handleFormSubmit = (e) => {
    e.preventDefault();
    onSubmit();
  };

  const defaultPlaceholder =
    field === 'cin'
      ? 'Enter full or partial CIN (e.g. U91543WB1991PTC100411 or 100411)'
      : field === 'previous'
      ? 'Enter a previous company name (e.g. Everline Foods Pvt Ltd)'
      : 'Search by company name, previous name, or CIN';

  const isLarge = size === 'lg';

  return (
    <form
      onSubmit={handleFormSubmit}
      className={`flex w-full min-w-0 flex-col border border-slate-200 bg-white transition-all focus-within:border-[#1a3a5c] focus-within:ring-4 focus-within:ring-[#eff6ff] sm:flex-row sm:items-center sm:rounded-full ${
        isLarge
          ? 'rounded-2xl p-1.5 shadow-search sm:p-2'
          : 'rounded-2xl p-1.5 shadow-card'
      }`}
    >
      {/* Field Selector inside unified pill (16px on mobile to prevent iOS zoom) */}
      <div className="relative flex min-w-0 shrink-0 items-center border-b border-slate-200 sm:border-b-0 sm:border-r sm:border-slate-200">
        <select
          aria-label="Search field"
          value={field}
          onChange={(e) => onFieldChange(e.target.value)}
          className={`khoj-field-select w-full cursor-pointer py-0 pr-9 pl-4 text-base font-medium text-slate-700 transition-colors hover:text-[#1a3a5c] focus:outline-none sm:w-auto sm:pl-5 ${
            isLarge ? 'h-11 sm:text-sm' : 'h-10 sm:text-[13px]'
          }`}
        >
          {FIELD_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3.5 h-4 w-4 text-slate-400"
          aria-hidden="true"
        />
      </div>

      {/* Text Input (16px on mobile to prevent iOS zoom) */}
      <div className="relative flex min-w-0 flex-1 items-center">
        <Search
          className="pointer-events-none absolute left-4 h-4 w-4 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder || defaultPlaceholder}
          aria-label="Search query"
          className={`w-full min-w-0 border-0 bg-transparent pr-10 pl-11 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none ${
            isLarge ? 'h-11 sm:text-[15px]' : 'h-10 sm:text-sm'
          }`}
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Clear search query"
            className="absolute right-2.5 flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        className={`mt-2 flex-shrink-0 rounded-xl bg-[#1a3a5c] font-semibold text-white transition-all hover:bg-[#122b46] active:scale-[0.99] sm:mt-0 sm:ml-2 sm:rounded-full cursor-pointer ${
          isLarge ? 'h-11 px-7 text-sm' : 'h-10 px-5 text-[13px]'
        }`}
      >
        Search
      </button>
    </form>
  );
}
