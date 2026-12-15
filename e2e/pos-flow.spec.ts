import { existsSync, readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

if (!process.env.NEXT_PUBLIC_SUPABASE_URL && existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const match = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (match) process.env[match[1]] ??= match[2];
  }
}

// BUILD_PLAN.md task 4.9: open register -> scan 3 items -> split
// payment -> receipt -> close register -> numbers correct. Runs
// against the real linked Supabase dev project, with its own
// store/user/variants created and torn down here.

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PASSWORD = "Verify-Pass-123!";
const EMAIL = "e2e-pos-owner@tillorbit.test";
const SHORT_CODE = "EPO";

let admin: SupabaseClient;
let storeId: string;

test.beforeAll(async () => {
  admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: store, error: storeErr } = await admin
    .from("stores")
    .insert({ name: "E2E POS Store", short_code: SHORT_CODE, onboarding_completed: true })
    .select()
    .single();
  if (storeErr) throw storeErr;
  storeId = store!.id;

  const { data: location } = await admin
    .from("locations")
    .insert({ store_id: storeId, name: "Main", is_default: true })
    .select()
    .single();

  const { data: owner } = await admin.auth.admin.createUser({
    email: EMAIL,
    password: PASSWORD,
    email_confirm: true,
  });
  await admin
    .from("store_members")
    .insert({ store_id: storeId, user_id: owner!.user!.id, role: "owner" });

  const { data: product } = await admin
    .from("products")
    .insert({ store_id: storeId, name: "E2E POS Shoe" })
    .select()
    .single();

  for (const [color, size, sku, price] of [
    ["Black", "40", "EPO000001", 2000],
    ["Black", "41", "EPO000002", 2100],
    ["White", "40", "EPO000003", 2200],
  ] as const) {
    const { data: variant } = await admin
      .from("variants")
      .insert({
        store_id: storeId,
        product_id: product!.id,
        color,
        size,
        sku,
        cost_price: 1000,
        sale_price: price,
      })
      .select()
      .single();

    await admin.rpc("apply_stock_movement", {
      p_store_id: storeId,
      p_variant_id: variant!.id,
      p_location_id: location!.id,
      p_qty_change: 10,
      p_reason: "initial_import",
      p_ref_type: "import",
      p_ref_id: null,
      p_note: "e2e seed",
      p_created_by: owner!.user!.id,
      p_approved_by: null,
    });
  }
});

test.afterAll(async () => {
  await admin.from("sale_payments").delete().eq("store_id", storeId);
  await admin.from("sale_lines").delete().eq("store_id", storeId);
  await admin.from("sales").delete().eq("store_id", storeId);
  await admin.from("cash_movements").delete().eq("store_id", storeId);
  await admin.from("register_sessions").delete().eq("store_id", storeId);
  await admin.from("stock_movements").delete().eq("store_id", storeId);
  await admin.from("stock_levels").delete().eq("store_id", storeId);
  await admin.from("variant_barcodes").delete().eq("store_id", storeId);
  await admin.from("variants").delete().eq("store_id", storeId);
  await admin.from("products").delete().eq("store_id", storeId);
  await admin.from("store_members").delete().eq("store_id", storeId);
  await admin.from("locations").delete().eq("store_id", storeId);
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

test("open register -> scan 3 items -> split payment -> receipt -> close register -> numbers correct", async ({
  page,
}) => {
  await login(page);

  await page.goto("/register");
  await page.fill('input[name="openingCash"]', "5000");
  await page.click('button:has-text("Open register")');
  await page.waitForURL(/\/register$/, { timeout: 10000 });

  await page.goto("/pos");
  const scanBox = page.locator(
    'input[placeholder="Scan barcode or search product / SKU"]',
  );
  for (const sku of ["EPO000001", "EPO000002", "EPO000003"]) {
    await scanBox.fill(sku);
    await scanBox.press("Enter");
  }

  await expect(page.locator("table tbody tr")).toHaveCount(3);
  await expect(page.locator("text=Rs 6,300").first()).toBeVisible();

  await page.click('button:has-text("Pay (F2)")');
  await page.fill('aside input[type="number"][placeholder="Amount"]', "4000");
  await page.click('button:has-text("Add")');
  await page.click('button:has-text("card")');
  await page.fill('aside input[type="number"][placeholder="Amount"]', "2300");
  await page.fill('input[placeholder="Reference"]', "CARD-REF-1");
  await page.click('button:has-text("Add")');
  await page.click('button:has-text("Complete sale")');
  await expect(page.locator("text=Sale complete")).toBeVisible({ timeout: 10000 });

  const [receiptPage] = await Promise.all([
    page.waitForEvent("popup"),
    page.click('a:has-text("View / print receipt")'),
  ]);
  // Waiting for the 'load' event alone races against the (app) segment's
  // Suspense loading.tsx fallback streaming in the real content — wait
  // for actual receipt text instead of a generic page-load signal.
  await expect(receiptPage.locator("body")).toContainText("Rs 6,300", { timeout: 10000 });
  const receiptText = (await receiptPage.locator("body").innerText()).toLowerCase();
  expect(receiptText).toContain("rs 6,300");
  expect(receiptText).toContain("cash");
  expect(receiptText).toContain("card");

  // Opening 5000 + cash payment 4000 = 9000 expected cash in drawer.
  await page.goto("/register");
  await page.fill('input[name="countedCash"]', "9000");
  await page.click('button:has-text("Close register")');
  await page.waitForURL(/\/register\/.+\/report$/, { timeout: 10000 });
  // The URL changes as soon as navigation starts, but the real report
  // content streams in a moment after (there's a skeleton loading
  // state in between) — wait for actual content, not just the URL.
  await page.waitForSelector("text=Difference", { timeout: 10000 });

  const reportText = await page.locator("body").innerText();
  expect(reportText).toContain("Rs 9,000"); // expected cash
  expect(reportText).toMatch(/Difference\s*\n?\s*Rs 0/); // counted matches exactly
});
