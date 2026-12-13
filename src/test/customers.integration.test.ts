// @vitest-environment node
//
// BUILD_PLAN.md task 7.7: a shop sale can be linked to a customer (the
// same customers table online orders use), and the sales.customer_id
// foreign key added in this task actually enforces referential
// integrity. Runs against the real linked Supabase dev project; skips
// quietly if .env.local isn't present.
import { existsSync, readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

function loadDotEnvLocal() {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) return;
  if (!existsSync(".env.local")) return;
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const match = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (match) process.env[match[1]] ??= match[2];
  }
}
loadDotEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasEnv = Boolean(url && anonKey && serviceKey);

describe.skipIf(!hasEnv)("customers: sale linkage and the sales.customer_id FK", () => {
  const PASSWORD = "Verify-Pass-123!";
  let admin: SupabaseClient;
  let asOwner: SupabaseClient;
  let store: { id: string };
  let location: { id: string };
  let variant: { id: string };
  let session: { id: string };
  let customer: { id: string };
  let ownerId: string;

  beforeAll(async () => {
    admin = createClient(url!, serviceKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: s } = await admin
      .from("stores")
      .insert({ name: "Customers Invariant Store", short_code: "CUI" })
      .select()
      .single();
    store = s!;

    const { data: loc } = await admin
      .from("locations")
      .insert({ store_id: store.id, name: "Main", is_default: true })
      .select()
      .single();
    location = loc!;

    const { data: product } = await admin
      .from("products")
      .insert({ store_id: store.id, name: "Customers Invariant Shoe" })
      .select()
      .single();

    const { data: v } = await admin
      .from("variants")
      .insert({
        store_id: store.id,
        product_id: product!.id,
        color: "Black",
        size: "40",
        sku: "CUI000001",
        cost_price: 1000,
        sale_price: 2000,
      })
      .select()
      .single();
    variant = v!;

    const { data: c } = await admin
      .from("customers")
      .insert({ store_id: store.id, name: "Walk-in Ali", phone_normalized: "03009998888" })
      .select()
      .single();
    customer = c!;

    const { data: owner } = await admin.auth.admin.createUser({
      email: "customers-invariant-owner@tillorbit.test",
      password: PASSWORD,
      email_confirm: true,
    });
    ownerId = owner!.user!.id;
    await admin.from("store_members").insert({ store_id: store.id, user_id: ownerId, role: "owner" });

    await admin.rpc("apply_stock_movement", {
      p_store_id: store.id,
      p_variant_id: variant.id,
      p_location_id: location.id,
      p_qty_change: 5,
      p_reason: "initial_import",
      p_ref_type: "import",
      p_ref_id: null,
      p_note: "seed",
      p_created_by: ownerId,
      p_approved_by: null,
    });

    asOwner = createClient(url!, anonKey!);
    await asOwner.auth.signInWithPassword({
      email: "customers-invariant-owner@tillorbit.test",
      password: PASSWORD,
    });

    const { data: sess } = await asOwner
      .from("register_sessions")
      .insert({ store_id: store.id, location_id: location.id, opened_by: ownerId, opening_cash: 0 })
      .select()
      .single();
    session = sess!;
  }, 30000);

  afterAll(async () => {
    if (!hasEnv) return;
    await admin.from("sale_payments").delete().eq("store_id", store.id);
    await admin.from("sale_lines").delete().eq("store_id", store.id);
    await admin.from("sales").delete().eq("store_id", store.id);
    await admin.from("register_sessions").delete().eq("store_id", store.id);
    await admin.from("stock_movements").delete().eq("store_id", store.id);
    await admin.from("stock_levels").delete().eq("store_id", store.id);
    await admin.from("customers").delete().eq("store_id", store.id);
    await admin.from("variants").delete().eq("store_id", store.id);
    await admin.from("products").delete().eq("store_id", store.id);
    await admin.from("store_members").delete().eq("store_id", store.id);
    await admin.from("locations").delete().eq("store_id", store.id);
    await admin.from("stores").delete().eq("id", store.id);
    await admin.auth.admin.deleteUser(ownerId);
  }, 30000);

  it("a sale can be linked to an existing customer (POS 'Customer (optional)')", async () => {
    const { data: sale, error } = await asOwner.rpc("complete_sale", {
      p_store_id: store.id,
      p_location_id: location.id,
      p_session_id: session.id,
      p_cashier_id: ownerId,
      p_customer_id: customer.id,
      p_discount_total: 0,
      p_idempotency_key: "customers-invariant-sale-1",
      p_lines: [{ variant_id: variant.id, qty: 1, unit_price: 2000, line_discount: 0 }],
      p_payments: [{ method: "cash", amount: 2000, reference: null }],
      p_approved_by: null,
    });
    expect(error).toBeNull();
    expect(sale!.customer_id).toBe(customer.id);

    const { data: viaCustomer } = await admin
      .from("sales")
      .select("id")
      .eq("store_id", store.id)
      .eq("customer_id", customer.id);
    expect(viaCustomer).toHaveLength(1);
  });

  it("the sales.customer_id FK rejects a non-existent customer id", async () => {
    const { error } = await asOwner.rpc("complete_sale", {
      p_store_id: store.id,
      p_location_id: location.id,
      p_session_id: session.id,
      p_cashier_id: ownerId,
      p_customer_id: "00000000-0000-0000-0000-000000000000",
      p_discount_total: 0,
      p_idempotency_key: "customers-invariant-sale-2",
      p_lines: [{ variant_id: variant.id, qty: 1, unit_price: 2000, line_discount: 0 }],
      p_payments: [{ method: "cash", amount: 2000, reference: null }],
      p_approved_by: null,
    });
    expect(error).not.toBeNull();
  });
});
