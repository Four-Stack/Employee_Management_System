/**
 * src/utils/format.js
 * Formatting helpers used by AttendancePage and DeductionsPage.
 */

/**
 * Formats an ISO date string into a human-readable date.
 * "2025-05-08" → "08 May 2025"
 */
export function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    day:   '2-digit',
    month: 'short',
    year:  'numeric',
  });
}

/**
 * Formats a PKR amount.
 * 12500 → "PKR 12,500"
 */
export function formatPKR(n) {
  if (n == null || n === '') return '—';
  return 'PKR ' + Number(n).toLocaleString('en-PK', { minimumFractionDigits: 0 });
}

/**
 * Converts an API/backend error into a readable message string.
 * Handles Error objects, plain strings, and response objects.
 */
export function toReadableError(err) {
  if (!err) return 'An unknown error occurred.';
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message;
  if (err?.error)   return err.error;
  if (err?.message) return err.message;
  return JSON.stringify(err);
}
