/**
 * Formats whole-rupee integers as "Rs 4,500" (comma thousands, no decimals).
 * Money in TillOrbit is always a whole PKR integer — never a float.
 */
export function formatPKR(amount: number): string {
  if (!Number.isInteger(amount)) {
    throw new Error(`formatPKR expects a whole-rupee integer, got ${amount}`);
  }
  const sign = amount < 0 ? "-" : "";
  const formatted = new Intl.NumberFormat("en-US").format(Math.abs(amount));
  return `${sign}Rs ${formatted}`;
}
