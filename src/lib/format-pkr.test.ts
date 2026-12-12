import { describe, expect, it } from "vitest";
import { formatPKR } from "./format-pkr";

describe("formatPKR", () => {
  it("formats with comma thousands and no decimals", () => {
    expect(formatPKR(4500)).toBe("Rs 4,500");
  });

  it("formats zero", () => {
    expect(formatPKR(0)).toBe("Rs 0");
  });

  it("formats large numbers", () => {
    expect(formatPKR(1234567)).toBe("Rs 1,234,567");
  });

  it("formats negative numbers", () => {
    expect(formatPKR(-500)).toBe("-Rs 500");
  });

  it("rejects non-integer amounts", () => {
    expect(() => formatPKR(4500.5)).toThrow();
  });
});
