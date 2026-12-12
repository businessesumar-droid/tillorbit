import { describe, expect, it } from "vitest";
import { normalizePhonePK } from "./normalize-phone-pk";

describe("normalizePhonePK", () => {
  it("accepts an already-normalized number", () => {
    expect(normalizePhonePK("03123456789")).toBe("03123456789");
  });

  it("removes spaces, dashes and brackets", () => {
    expect(normalizePhonePK("0312-3456789")).toBe("03123456789");
    expect(normalizePhonePK("0312 345 6789")).toBe("03123456789");
    expect(normalizePhonePK("(0312) 3456789")).toBe("03123456789");
  });

  it("converts a +92 prefix", () => {
    expect(normalizePhonePK("+923123456789")).toBe("03123456789");
  });

  it("converts a 0092 prefix", () => {
    expect(normalizePhonePK("00923123456789")).toBe("03123456789");
  });

  it("converts a bare 92 prefix", () => {
    expect(normalizePhonePK("923123456789")).toBe("03123456789");
  });

  it("converts Urdu digits before normalizing", () => {
    expect(normalizePhonePK("۰۳۱۲۳۴۵۶۷۸۹")).toBe("03123456789");
  });

  it("returns null for a number that is not a valid Pakistani mobile", () => {
    expect(normalizePhonePK("12345")).toBeNull();
    expect(normalizePhonePK("02123456789")).toBeNull(); // landline-style, not 03
    expect(normalizePhonePK("031234567890")).toBeNull(); // too many digits
    expect(normalizePhonePK("not a phone")).toBeNull();
  });
});
