/**
 * Normalizes and validates a Shopify shop domain input (the owner might
 * type "bounzar", "bounzar.myshopify.com", or paste a full admin URL).
 * Returns null if it can't be turned into a valid *.myshopify.com host.
 */
export function normalizeShopDomain(raw: string): string | null {
  let value = raw.trim().toLowerCase();
  value = value.replace(/^https?:\/\//, "").replace(/\/.*$/, "");

  if (!value.includes(".")) {
    value = `${value}.myshopify.com`;
  }

  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(value) ? value : null;
}
