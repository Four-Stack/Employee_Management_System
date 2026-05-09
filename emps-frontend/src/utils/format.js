/**
 * src/utils/format.js
 * Formatting helpers used across the app.
 */

/**
 * Formats a value as PKR currency.
 * 12500 → "PKR 12,500"
 */
export const formatCurrency = (value) => {
  const numeric = Number(value || 0);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 2,
  }).format(numeric);
};

/**
 * Formats an ISO date string into a human-readable date.
 * "2025-05-08" → "08 May 2025"
 */
export const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

/**
 * Formats a PKR amount (short form, no decimals).
 * 12500 → "PKR 12,500"
 */
export const formatPKR = (n) => {
  if (n == null || n === "") return "—";
  return "PKR " + Number(n).toLocaleString("en-PK", { minimumFractionDigits: 0 });
};

/**
 * Converts an API/backend error into a readable message string.
 * Handles Error objects, plain strings, and response objects.
 */
export const toReadableError = (error) => {
  if (!error) return "Something went wrong.";
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (error?.error) return error.error;
  if (error?.message) return error.message;
  return JSON.stringify(error);
};
