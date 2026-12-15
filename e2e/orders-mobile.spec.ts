import { existsSync, readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

if (!process.env.NEXT_PUBLIC_SUPABASE_URL && existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const match = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (match) process.env[match[1]] ??= match[2];
  }
}

// BUILD_PLAN.md task 7.8: mobile layout check for the online orders
// screens (list + detail) — SPEC §5.13 is where Younus, the
// order_agent, actually works, often from a phone. Runs at a real
// phone viewport (iPhone 12-ish, 390x844) against the linked dev
// Supabase project, with its own store/user/order created and torn
// down here.

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PASSWORD = "Verify-Pass-123!";
const EMAIL = "e2e-orders-mobile-owner@tillorbit.test";
const SHORT_CODE = "EOM";

let admin: SupabaseClient;
let storeId: string;
let orderId: string;

test.describe.configure({ mode: "serial" });
test.use({ viewport: { width: 390, height: 844 } });

test.beforeAll(async () => {
  admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: store, error: storeErr } = await admin
    .from("stores")
    .insert({ name: "E2E Orders Mobile Store", short_code: SHORT_CODE, onboarding_completed: true })
    .select()
    .single();
  if (storeErr) throw storeErr;
  storeId = store!.id;

  const { data: customer } = await admin
    .from("customers")
    .insert({ store_id: storeId, name: "Mobile Test Customer", phone_normalized: "03001234567" })
    .select()
    .single();

  const { data: order } = await admin
    .from("online_orders")
    .insert({
      store_id: storeId,
      shopify_order_id: "e2e-mobile-order-1",
      order_number: "#9001",
      customer_id: customer!.id,
      customer_name: "Mobile Test Customer",
      phone_raw: "0300-1234567",
      phone_normalized: "03001234567",
      address: "House 1, Street 2",
      city: "Karachi",
      total: 3000,
      status: "pending",
    })
    .select()
    .single();
  orderId = order!.id;

  const { data: user, error: userErr } = await admin.auth.admin.createUser({
    email: EMAIL,
    password: PASSWORD,
    email_confirm: true,
  });
  if (userErr) throw userErr;
  await admin.from("store_members").insert({ store_id: storeId, user_id: user!.user.id, role: "owner" });
});

test.afterAll(async () => {
  await admin.from("online_orders").delete().eq("store_id", storeId);
  await admin.from("customers").delete().eq("store_id", storeId);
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

async function hasNoHorizontalOverflow(page: Page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  return scrollWidth <= clientWidth + 1; // 1px tolerance for subpixel rounding
}

test("orders list fits a phone screen without horizontal overflow", async ({ page }) => {
  await login(page);
  await page.goto("/orders");
  await expect(page.locator('h1:has-text("Online orders")')).toBeVisible();
  expect(await hasNoHorizontalOverflow(page)).toBe(true);

  // The table itself is allowed to scroll horizontally inside its own
  // box (overflow-x-auto) — the page around it must not.
  await expect(page.locator("table")).toBeVisible();
});

test("order detail fits a phone screen without horizontal overflow", async ({ page }) => {
  await login(page);
  await page.goto(`/orders/${orderId}`);
  await expect(page.locator('h1:has-text("#9001")')).toBeVisible();
  expect(await hasNoHorizontalOverflow(page)).toBe(true);

  // Status buttons (pending -> confirmed/cancelled/duplicate/fake)
  // must stay reachable, not get clipped off-screen.
  await expect(page.locator('button:has-text("Confirmed")')).toBeVisible();
});
