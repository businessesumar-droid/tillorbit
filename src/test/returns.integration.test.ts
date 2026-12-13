// @vitest-environment node
//
// BUILD_PLAN.md task 5.7: cannot return more than sold; refund cannot
// exceed what was paid; a damaged return does not restock. Runs against
// the real linked Supabase dev project (see store-isolation.integration
// .test.ts for why this isn't mocked); skips quietly if .env.local isn't
// present.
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

describe.skipIf(!hasEnv)("returns: complete_return invariants", () => {
  const PASSWORD = "Verify-Pass-123!";
  let admin: SupabaseClient;
  let asOwner: SupabaseClient;
  let store: { id: string };
  let location: { id: string };
  let variant: { id: string };
  let session: { id: string };
  let sale: { id: string };
  let saleLineId: string;
  let ownerId: string;

  beforeAll(async () => {
    admin = createClient(url!, serviceKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: s } = await admin
      .from("stores")
      .insert({ name: "Returns Invariant Store", short_code: "RTI" })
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
      .insert({ store_id: store.id, name: "Returns Invariant Shoe" })
      .select()
      .single();

    const { data: v } = await admin
      .from("variants")
      .insert({
        store_id: store.id,
        product_id: product!.id,
        color: "Black",
        size: "40",
        sku: "RTI000001",
        cost_price: 1000,
        sale_price: 2000,
      })
      .select()
      .single();
    variant = v!;

    const { data: owner } = await admin.auth.admin.createUser({
      email: "returns-invariant-owner@tillorbit.test",
      password: PASSWORD,
      email_confirm: true,
    });
    ownerId = owner!.user!.id;
    await admin
      .from("store_members")
      .insert({ store_id: store.id, user_id: ownerId, role: "owner" });

    await admin.rpc("apply_stock_movement", {
      p_store_id: store.id,
      p_variant_id: variant.id,
      p_location_id: location.id,
      p_qty_change: 10,
      p_reason: "initial_import",
      p_ref_type: "import",
      p_ref_id: null,
      p_note: "seed",
      p_created_by: ownerId,
      p_approved_by: null,
    });

    asOwner = createClient(url!, anonKey!);
    await asOwner.auth.signInWithPassword({
      email: "returns-invariant-owner@tillorbit.test",
      password: PASSWORD,
    });

    const { data: sess } = await asOwner
      .from("register_sessions")
      .insert({
        store_id: store.id,
        location_id: location.id,
        opened_by: ownerId,
        opening_cash: 0,
      })
      .select()
      .single();
    session = sess!;

    const { data: s1 } = await asOwner.rpc("complete_sale", {
      p_store_id: store.id,
      p_location_id: location.id,
      p_session_id: session.id,
      p_cashier_id: ownerId,
      p_customer_id: null,
      p_discount_total: 0,
      p_idempotency_key: "invariant-sale-1",
      p_lines: [{ variant_id: variant.id, qty: 3, unit_price: 2000, line_discount: 0 }],
      p_payments: [{ method: "cash", amount: 6000, reference: null }],
      p_approved_by: null,
    });
    sale = s1!;

    const { data: lines } = await admin
      .from("sale_lines")
      .select("id")
      .eq("sale_id", sale.id);
    saleLineId = lines![0].id;
  }, 30000);

  afterAll(async () => {
    if (!hasEnv) return;
    await admin.from("return_payments").delete().eq("store_id", store.id);
    await admin.from("return_lines").delete().eq("store_id", store.id);
    await admin.from("returns").delete().eq("store_id", store.id);
    await admin.from("sale_payments").delete().eq("store_id", store.id);
    await admin.from("sale_lines").delete().eq("store_id", store.id);
    await admin.from("sales").delete().eq("store_id", store.id);
    await admin.from("register_sessions").delete().eq("store_id", store.id);
    await admin.from("stock_movements").delete().eq("store_id", store.id);
    await admin.from("stock_levels").delete().eq("store_id", store.id);
    await admin.from("variants").delete().eq("store_id", store.id);
    await admin.from("products").delete().eq("store_id", store.id);
    await admin.from("store_members").delete().eq("store_id", store.id);
    await admin.from("locations").delete().eq("store_id", store.id);
    await admin.from("stores").delete().eq("id", store.id);
    await admin.auth.admin.deleteUser(ownerId);
  }, 30000);

  it("a damaged return does not restock", async () => {
    const { data: onHandBefore } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id)
      .single();

    const { error } = await asOwner.rpc("complete_return", {
      p_store_id: store.id,
      p_original_sale_id: sale.id,
      p_session_id: session.id,
      p_location_id: location.id,
      p_reason: "damaged in transit",
      p_lines: [
        {
          sale_line_id: saleLineId,
          variant_id: variant.id,
          qty: 1,
          condition: "damaged",
          refund_amount: 2000,
        },
      ],
      p_payments: [{ method: "cash", amount: 2000 }],
      p_created_by: ownerId,
      p_approved_by: null,
    });
    expect(error).toBeNull();

    const { data: onHandAfter } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id)
      .single();
    expect(onHandAfter!.on_hand).toBe(onHandBefore!.on_hand);
  });

  it("cannot return more than was sold (minus what's already returned)", async () => {
    // 3 sold, 1 already returned above -> only 2 remain returnable.
    const { error } = await asOwner.rpc("complete_return", {
      p_store_id: store.id,
      p_original_sale_id: sale.id,
      p_session_id: session.id,
      p_location_id: location.id,
      p_reason: "test over-return",
      p_lines: [
        {
          sale_line_id: saleLineId,
          variant_id: variant.id,
          qty: 3,
          condition: "resellable",
          // Kept within the remaining paid budget (6000 paid - 2000
          // already refunded = 4000) so this trips the QTY check, not
          // the refund-amount check.
          refund_amount: 3900,
        },
      ],
      p_payments: [],
      p_created_by: ownerId,
      p_approved_by: null,
    });
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/exceeds remaining sold qty/);
  });

  it("cannot refund more than was paid", async () => {
    // Paid 6000 total, already refunded 2000 above -> only 4000 left.
    const { error } = await asOwner.rpc("complete_return", {
      p_store_id: store.id,
      p_original_sale_id: sale.id,
      p_session_id: session.id,
      p_location_id: location.id,
      p_reason: "test over-refund",
      p_lines: [
        {
          sale_line_id: saleLineId,
          variant_id: variant.id,
          qty: 2,
          condition: "resellable",
          refund_amount: 5000,
        },
      ],
      p_payments: [],
      p_created_by: ownerId,
      p_approved_by: null,
    });
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/exceeds what was paid/);
  });

  it("a resellable return within the remaining limit succeeds and restocks", async () => {
    const { data: onHandBefore } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id)
      .single();

    const { error } = await asOwner.rpc("complete_return", {
      p_store_id: store.id,
      p_original_sale_id: sale.id,
      p_session_id: session.id,
      p_location_id: location.id,
      p_reason: "wrong color",
      p_lines: [
        {
          sale_line_id: saleLineId,
          variant_id: variant.id,
          qty: 2,
          condition: "resellable",
          refund_amount: 4000,
        },
      ],
      p_payments: [{ method: "cash", amount: 4000 }],
      p_created_by: ownerId,
      p_approved_by: null,
    });
    expect(error).toBeNull();

    const { data: onHandAfter } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id)
      .single();
    expect(onHandAfter!.on_hand).toBe(onHandBefore!.on_hand + 2);
  });
});
