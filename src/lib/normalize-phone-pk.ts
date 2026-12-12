// Eastern Arabic (Urdu) digits → ASCII digits, e.g. "۰۳۱۲" → "0312".
const URDU_DIGITS: Record<string, string> = {
  "۰": "0",
  "۱": "1",
  "۲": "2",
  "۳": "3",
  "۴": "4",
  "۵": "5",
  "۶": "6",
  "۷": "7",
  "۸": "8",
  "۹": "9",
};

/**
 * Normalizes a Pakistani mobile number to 11 digits starting "03"
 * (e.g. "0312-3456789"). Returns null if it cannot be normalized to a
 * valid-looking Pakistani mobile number. Used for duplicate/fake-order
 * checks and as the unique customer key per store.
 */
export function normalizePhonePK(raw: string): string | null {
  const withAsciiDigits = raw.replace(
    /[۰-۹]/g,
    (d) => URDU_DIGITS[d] ?? d,
  );

  // Drop spaces, dashes, brackets, and a leading "+".
  const stripped = withAsciiDigits.replace(/[\s\-()+]/g, "");

  // Keep only digits (defends against any other stray characters).
  const digitsOnly = stripped.replace(/\D/g, "");

  let digits = digitsOnly;
  if (digits.startsWith("0092")) {
    digits = "0" + digits.slice(4);
  } else if (digits.startsWith("92")) {
    digits = "0" + digits.slice(2);
  }

  if (/^03\d{9}$/.test(digits)) {
    return digits;
  }
  return null;
}
