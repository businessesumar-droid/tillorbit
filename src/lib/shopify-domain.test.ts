import { describe, expect, it } from "vitest";
import { normalizeShopDomain } from "./shopify-domain";

describe("normalizeShopDomain", () => {
  it("accepts a bare shop name and adds the suffix", () => {
    expect(normalizeShopDomain("bounzar")).toBe("bounzar.myshopify.com");
  });

  it("accepts an already-full domain", () => {
    expect(normalizeShopDomain("bounzar.myshopify.com")).toBe(
      "bounzar.myshopify.com",
    );
  });

  it("strips a protocol and path from a pasted admin URL", () => {
    expect(normalizeShopDomain("https://bounzar.myshopify.com/admin")).toBe(
      "bounzar.myshopify.com",
    );
  });

  it("lowercases and trims", () => {
    expect(normalizeShopDomain("  Bounzar.MyShopify.com  ")).toBe(
      "bounzar.myshopify.com",
    );
  });

  it("rejects a non-Shopify domain", () => {
    expect(normalizeShopDomain("example.com")).toBeNull();
  });

  it("rejects empty input", () => {
    expect(normalizeShopDomain("")).toBeNull();
  });
});
