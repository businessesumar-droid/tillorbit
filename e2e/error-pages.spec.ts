import { existsSync, readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

if (!process.env.NEXT_PUBLIC_SUPABASE_URL && existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const match = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (match) process.env[match[1]] ??= match[2];
  }
}

// BUILD_PLAN.md task 8.3: a branded 404 instead of the Next.js
// default blank page for a signed-in user hitting a URL that
// doesn't exist (an unauthenticated visitor is sent to /login first
// by the session middleware, by design — this only matters once
// inside the app).

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PASSWORD = "Verify-Pass-123!";
const EMAIL = "e2e-error-pages-owner@tillorbit.test";
const SHORT_CODE = "EEP";

let admin: SupabaseClient;
let storeId: string;

test.beforeAll(async () => {
  admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: store, error: storeErr } = await admin
    .from("stores")
    .insert({ name: "E2E Error Pages Store", short_code: SHORT_CODE, onboarding_completed: true })
    .select()
    .single();
  if (storeErr) throw storeErr;
  storeId = store!.id;

  const { data: userData, error: userErr } = await admin.auth.admin.createUser({
    email: EMAIL,
    password: PASSWORD,
    email_confirm: true,
  });
  if (userErr) throw userErr;
  await admin.from("store_members").insert({ store_id: storeId, user_id: userData!.user.id, role: "owner" });
});

test.afterAll(async () => {
  await admin.from("store_members").delete().eq("store_id", storeId);
  await admin.from("stores").delete().eq("id", storeId);
  const { data: list } = await admin.auth.admin.listUsers();
  const u = list?.users.find((x) => x.email === EMAIL);
  if (u) await admin.auth.admin.deleteUser(u.id);
});

async function login(page: Page) {
  await page.goto("/login");
  await page.fill("#email", EMAIL);
  await page.fill("#password", PASSWORD);
  await page.click('button:has-text("Log in")');
  await page.waitForURL(/\/$/, { timeout: 10000 });
}

test("an unknown URL shows the branded not-found page", async ({ page }) => {
  await login(page);
  await page.goto("/this-page-does-not-exist");
  await expect(page.locator('h1:has-text("Page not found")')).toBeVisible();
  await expect(page.locator('a:has-text("Go to Home")')).toBeVisible();
});
