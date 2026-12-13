import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Verifies a webhook's HMAC signature (SPEC §7.4 step 1): base64
 * HMAC-SHA256 of the RAW request body, keyed with the app's client
 * secret, in the `X-Shopify-Hmac-Sha256` header — mirrors Shopify's
 * own sample code exactly (confirmed against shopify.dev Dec 2026).
 * Must be called with the raw body text read BEFORE any JSON parsing,
 * or the signature will never match.
 *
 * This is a pure function (no module-level secrets or fetches), kept
 * in its own file so it can be unit tested directly — `shopify.ts`
 * carries a `server-only` guard that would otherwise block importing
 * it from a test.
 */
export function verifyShopifyWebhookHmac(
  rawBody: string,
  hmacHeader: string | null,
  clientSecret: string,
): boolean {
  if (!hmacHeader) return false;

  const computedDigest = createHmac("sha256", clientSecret)
    .update(rawBody, "utf8")
    .digest("base64");

  const computed = Buffer.from(computedDigest, "base64");
  const received = Buffer.from(hmacHeader, "base64");
  if (computed.length !== received.length) return false;

  return timingSafeEqual(computed, received);
}
