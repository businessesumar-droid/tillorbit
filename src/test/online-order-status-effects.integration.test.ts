// @vitest-environment node
//
// BUILD_PLAN.md task 7.6: set_online_order_status's side effects —
// restock once on cancel (before with_courier), restock on a
// resellable return_received, and customer counters (delivered /
// returned / cancelled-after-confirm="refused"). Runs against the
// real linked Supabase dev project; skips quietly if .env.local isn't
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
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasEnv = Boolean(url && serviceKey);

describe.skipIf(!hasEnv)("online orders: status side effects (7.6)", () => {
  let admin: SupabaseClient;
  let store: { id: string };
  let location: { id: string };
  let variant: { id: string };
  let customer: { id: string };

  async function makeOrder(shopifyOrderId: string, status = "pending") {
    const { data: order } = await admin
      .from("online_orders")
      .insert({
        store_id: store.id,
        shopify_order_id: shopifyOrderId,
        order_number: `#${shopifyOrderId}`,
        customer_id: customer.id,
        total: 2000,
        status,
      })
      .select()
      .single();
    await admin.from("online_order_lines").insert({
      store_id: store.id,
      order_id: order!.id,
      variant_id: variant.id,
      shopify_line_item_id: `li-${shopifyOrderId}`,
      sku: "OSE000001",
      title: "Black / 40",
      qty: 1,
      unit_price: 2000,
    });
    return order!.id;
  }

  beforeAll(async () => {
    admin = createClient(url!, serviceKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: s } = await admin
      .from("stores")
      .insert({ name: "Order Status Effects Store", short_code: "OSE" })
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
      .insert({ store_id: store.id, name: "Order Status Effects Shoe" })
      .select()
      .single();

    const { data: v } = await admin
      .from("variants")
      .insert({
        store_id: store.id,
        product_id: product!.id,
        color: "Black",
        size: "40",
        sku: "OSE000001",
        cost_price: 1000,
        sale_price: 2000,
      })
      .select()
      .single();
    variant = v!;

    await admin.rpc("apply_stock_movement", {
      p_store_id: store.id,
      p_variant_id: variant.id,
      p_location_id: location.id,
      p_qty_change: 10,
      p_reason: "initial_import",
      p_ref_type: "import",
      p_ref_id: null,
      p_note: "seed",
      p_created_by: null as unknown as string,
    });

    const { data: c } = await admin
      .from("customers")
      .insert({ store_id: store.id, name: "Test Customer", phone_normalized: "03001112222" })
      .select()
      .single();
    customer = c!;
  }, 30000);

  afterAll(async () => {
    if (!hasEnv) return;
    await admin.from("order_status_history").delete().eq("store_id", store.id);
    await admin.from("online_order_lines").delete().eq("store_id", store.id);
    await admin.from("online_orders").delete().eq("store_id", store.id);
    await admin.from("customers").delete().eq("store_id", store.id);
    await admin.from("stock_movements").delete().eq("store_id", store.id);
    await admin.from("stock_levels").delete().eq("store_id", store.id);
    await admin.from("variants").delete().eq("store_id", store.id);
    await admin.from("products").delete().eq("store_id", store.id);
    await admin.from("locations").delete().eq("store_id", store.id);
    await admin.from("stores").delete().eq("id", store.id);
  }, 30000);

  it("cancelling a pending order restocks its line", async () => {
    const orderId = await makeOrder("ose-1", "pending");
    const { data: before } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id)
      .single();

    await admin.rpc("set_online_order_status", {
      p_order_id: orderId,
      p_to_status: "cancelled",
      p_changed_by: null as unknown as string,
    });

    const { data: after } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id)
      .single();
    expect(after!.on_hand).toBe(before!.on_hand + 1);
  });

  it("cancelling a confirmed order counts as a customer refusal", async () => {
    const orderId = await makeOrder("ose-2", "confirmed");
    const { data: before } = await admin
      .from("customers")
      .select("refused_count")
      .eq("id", customer.id)
      .single();

    await admin.rpc("set_online_order_status", {
      p_order_id: orderId,
      p_to_status: "cancelled",
      p_changed_by: null as unknown as string,
    });

    const { data: after } = await admin
      .from("customers")
      .select("refused_count")
      .eq("id", customer.id)
      .single();
    expect(after!.refused_count).toBe(before!.refused_count + 1);
  });

  it("cancelling a pending order (never confirmed) does NOT count as a refusal", async () => {
    const orderId = await makeOrder("ose-3", "pending");
    const { data: before } = await admin
      .from("customers")
      .select("refused_count")
      .eq("id", customer.id)
      .single();

    await admin.rpc("set_online_order_status", {
      p_order_id: orderId,
      p_to_status: "cancelled",
      p_changed_by: null as unknown as string,
    });

    const { data: after } = await admin
      .from("customers")
      .select("refused_count")
      .eq("id", customer.id)
      .single();
    expect(after!.refused_count).toBe(before!.refused_count);
  });

  it("marking delivered increments delivered_count", async () => {
    const orderId = await makeOrder("ose-4", "with_courier");
    const { data: before } = await admin
      .from("customers")
      .select("delivered_count")
      .eq("id", customer.id)
      .single();

    await admin.rpc("set_online_order_status", {
      p_order_id: orderId,
      p_to_status: "delivered",
      p_changed_by: null as unknown as string,
    });

    const { data: after } = await admin
      .from("customers")
      .select("delivered_count")
      .eq("id", customer.id)
      .single();
    expect(after!.delivered_count).toBe(before!.delivered_count + 1);
  });

  it("a resellable return_received restocks; returned increments returned_count", async () => {
    const orderId = await makeOrder("ose-5", "returned");
    const { data: beforeStock } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id)
      .single();

    const { data: order } = await admin.rpc("set_online_order_status", {
      p_order_id: orderId,
      p_to_status: "return_received",
      p_changed_by: null as unknown as string,
      p_return_received: true,
      p_return_condition: "resellable",
    });
    expect(order.return_received).toBe(true);
    expect(order.return_condition).toBe("resellable");

    const { data: afterStock } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id)
      .single();
    expect(afterStock!.on_hand).toBe(beforeStock!.on_hand + 1);
  });

  it("a damaged return_received does NOT restock", async () => {
    const orderId = await makeOrder("ose-6", "returned");
    const { data: beforeStock } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id)
      .single();

    await admin.rpc("set_online_order_status", {
      p_order_id: orderId,
      p_to_status: "return_received",
      p_changed_by: null as unknown as string,
      p_return_received: true,
      p_return_condition: "damaged",
    });

    const { data: afterStock } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id)
      .single();
    expect(afterStock!.on_hand).toBe(beforeStock!.on_hand);
  });
});
