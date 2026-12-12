import { describe, expect, it } from "vitest";
import { isValidPin } from "./pin";

describe("isValidPin", () => {
  it("accepts 4 to 6 digits", () => {
    expect(isValidPin("1234")).toBe(true);
    expect(isValidPin("123456")).toBe(true);
    expect(isValidPin("12345")).toBe(true);
  });

  it("rejects too short, too long, or non-digit PINs", () => {
    expect(isValidPin("123")).toBe(false);
    expect(isValidPin("1234567")).toBe(false);
    expect(isValidPin("12a4")).toBe(false);
    expect(isValidPin("")).toBe(false);
  });
});
