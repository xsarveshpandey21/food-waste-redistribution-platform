import { format, formatDistanceToNowStrict, isValid } from 'date-fns';

// Join class names, skipping falsy values
export function cn(...parts) {
  return parts.flat().filter(Boolean).join(' ');
}

const toDate = (d) => (d instanceof Date ? d : new Date(d));

export function formatDate(d, pattern = 'd MMM yyyy') {
  const date = toDate(d);
  return d && isValid(date) ? format(date, pattern) : '—';
}

export function formatDateTime(d) {
  return formatDate(d, 'd MMM yyyy, h:mm a');
}

export function timeAgo(d) {
  const date = toDate(d);
  return d && isValid(date) ? `${formatDistanceToNowStrict(date)} ago` : '—';
}

export function formatNumber(n) {
  return new Intl.NumberFormat('en-IN').format(Number(n) || 0);
}

export function formatDistance(km) {
  if (km == null || Number.isNaN(Number(km))) return '';
  const n = Number(km);
  return n < 1 ? `${Math.round(n * 1000)} m` : `${n.toFixed(1)} km`;
}

export function initials(name = '') {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || '?'
  );
}

export function titleCase(s = '') {
  return s.replace(/[_-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

// Extract a human-readable message from an axios error
export function getErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback;
  if (err.response?.data?.message) return err.response.data.message;
  if (err.code === 'ERR_NETWORK') return 'Cannot reach the server. Check your connection.';
  return err.message || fallback;
}
