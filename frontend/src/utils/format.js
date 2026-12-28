export function formatINR(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatCompactINR(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '—';
  if (num >= 1e7) return `₹${(num / 1e7).toFixed(2)} Cr`;
  if (num >= 1e5) return `₹${(num / 1e5).toFixed(1)} L`;
  return formatINR(num);
}

export function formatDate(isoDate) {
  if (!isoDate) return '—';
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

// Restrained corporate status badge styles (minimal color palette)
export function getStatusBadgeClasses(status) {
  switch (status) {
    case 'Active':
      return 'bg-[#eff6ff] text-[#1a3a5c] border-[#dbeafe]';
    case 'Amalgamated':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    case 'Under Liquidation':
      return 'bg-slate-100 text-slate-600 border-slate-300';
    case 'Strike Off':
      return 'bg-white text-slate-500 border-slate-300';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

export const FIELD_OPTIONS = [
  { value: 'ALL', label: 'All Fields' },
  { value: 'current', label: 'Company Name' },
  { value: 'previous', label: 'Previous Company Name' },
  { value: 'cin', label: 'CIN' },
];
