const KARACHI_TZ = "Asia/Karachi";

/**
 * Formats a date/time as "12 Dec 2026, 4:35 PM" in Asia/Karachi,
 * regardless of the input's own timezone or the server's local timezone.
 * Dates are always stored UTC; this is only for display.
 */
export function toKarachiTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone: KARACHI_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
  // Intl gives "12 Dec 2026, 4:35 pm" (lowercase am/pm) — spec wants "PM".
  return formatted.replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());
}

/**
 * Returns "today" as YYYY-MM-DD in Asia/Karachi — used to decide what
 * "today" means for reports and Home cards (never the server's UTC day).
 */
export function karachiDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: KARACHI_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * Converts a Karachi calendar-day range ("YYYY-MM-DD" to "YYYY-MM-DD",
 * inclusive) into a half-open [fromUtc, toExclusiveUtc) UTC range for
 * querying timestamptz columns. Karachi is always UTC+5 (no DST), so
 * midnight there is never the same instant as UTC midnight — a naive
 * `${date}T00:00:00Z` filter silently shifts the whole range by 5 hours.
 */
export function karachiDayRangeUtc(
  from: string,
  to: string,
): { fromUtc: string; toExclusiveUtc: string } {
  const fromUtc = new Date(`${from}T00:00:00+05:00`).toISOString();
  const toExclusiveUtc = new Date(
    new Date(`${to}T00:00:00+05:00`).getTime() + 86400000,
  ).toISOString();
  return { fromUtc, toExclusiveUtc };
}
