import { describe, expect, it } from "vitest";
import { normalizeShortCode } from "./short-code";

describe("normalizeShortCode", () => {
  it("accepts 2-5 letters and upper-cases them", () => {
    expect(normalizeShortCode("bzr")).toBe("BZR");
    expect(normalizeShortCode("AB")).toBe("AB");
    expect(normalizeShortCode("ABCDE")).toBe("ABCDE");
  });

  it("trims surrounding whitespace", () => {
    expect(normalizeShortCode("  bzr  ")).toBe("BZR");
  });

  it("rejects codes that are too short, too long, or not letters", () => {
    expect(normalizeShortCode("A")).toBeNull();
    expect(normalizeShortCode("ABCDEF")).toBeNull();
    expect(normalizeShortCode("AB1")).toBeNull();
    expect(normalizeShortCode("")).toBeNull();
  });
});
