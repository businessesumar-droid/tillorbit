// @vitest-environment node
import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyShopifyWebhookHmac } from "./shopify-hmac";

const SECRET = "test-client-secret";

function sign(body: string, secret = SECRET): string {
  return createHmac("sha256", secret).update(body, "utf8").digest("base64");
}

describe("verifyShopifyWebhookHmac", () => {
  it("accepts a correctly signed payload", () => {
    const body = JSON.stringify({ id: 123, note: "hello" });
    expect(verifyShopifyWebhookHmac(body, sign(body), SECRET)).toBe(true);
  });

  it("rejects a tampered body (signature no longer matches)", () => {
    const originalBody = JSON.stringify({ id: 123, total: 1000 });
    const signature = sign(originalBody);
    const tamperedBody = JSON.stringify({ id: 123, total: 999999 });
    expect(verifyShopifyWebhookHmac(tamperedBody, signature, SECRET)).toBe(false);
  });

  it("rejects a signature made with the wrong secret", () => {
    const body = JSON.stringify({ id: 123 });
    const signature = sign(body, "wrong-secret");
    expect(verifyShopifyWebhookHmac(body, signature, SECRET)).toBe(false);
  });

  it("rejects a missing header", () => {
    const body = JSON.stringify({ id: 123 });
    expect(verifyShopifyWebhookHmac(body, null, SECRET)).toBe(false);
  });

  it("rejects garbage that isn't valid base64/HMAC-shaped", () => {
    const body = JSON.stringify({ id: 123 });
    expect(verifyShopifyWebhookHmac(body, "not-a-real-signature", SECRET)).toBe(false);
  });
});
