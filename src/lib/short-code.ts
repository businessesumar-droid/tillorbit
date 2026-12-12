/**
 * Validates and normalizes a store short code: 2–5 uppercase letters,
 * used in SKUs and receipt numbers (e.g. "BZR" → BZR000001, BZR-000001).
 * Accepts lowercase input and upper-cases it; returns null if invalid.
 */
export function normalizeShortCode(raw: string): string | null {
  const upper = raw.trim().toUpperCase();
  return /^[A-Z]{2,5}$/.test(upper) ? upper : null;
}
