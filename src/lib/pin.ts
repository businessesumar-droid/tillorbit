/** A manager PIN is 4–6 digits (SPEC.md §2.2). */
export function isValidPin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}
