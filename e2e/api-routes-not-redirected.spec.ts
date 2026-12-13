import { test, expect } from "@playwright/test";

// BUILD_PLAN.md task 8.2 (security review): found a real bug while
// checking "webhook verification" and "rate limits" — the session
// middleware (src/lib/supabase/middleware.ts) redirected every
// unauthenticated request to /login, API routes included, so
// server-to-server callers with no Supabase session cookie (the
// Shopify webhook, the push-stock and backup-export cron jobs) never
// actually reached their own auth check. Each of these routes must
// answer directly — 401/400, not a 307 redirect to an HTML page — to
// an unauthenticated request with no cookies at all.

test("an unauthenticated POST to the Shopify webhook route is answered directly, not redirected to /login", async ({
  request,
}) => {
  const response = await request.post("/api/shopify/webhook", {
    headers: { "x-shopify-shop-domain": "nonexistent-shop.myshopify.com", "x-shopify-topic": "orders/create", "x-shopify-webhook-id": "test-1" },
    data: {},
    maxRedirects: 0,
  });
  expect(response.status()).not.toBe(307);
  expect(response.status()).toBe(404); // "Unknown shop" — reached the real handler.
});

test("an unauthenticated POST to the backup export cron route is answered directly, not redirected to /login", async ({
  request,
}) => {
  const response = await request.post("/api/backup/export", {
    headers: { authorization: "Bearer wrong-secret" },
    maxRedirects: 0,
  });
  expect(response.status()).not.toBe(307);
  expect(response.status()).toBe(401); // reached the real handler, which rejected the bad secret.
});

test("an unauthenticated POST to the push-stock cron route is answered directly, not redirected to /login", async ({
  request,
}) => {
  const response = await request.post("/api/shopify/push-stock", {
    headers: { authorization: "Bearer wrong-secret" },
    maxRedirects: 0,
  });
  expect(response.status()).not.toBe(307);
  expect(response.status()).toBe(401);
});
