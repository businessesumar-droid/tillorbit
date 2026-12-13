// @vitest-environment node
//
// BUILD_PLAN.md task 7.2: the orders webhook's order-creation and
// cancellation logic (SPEC §7.4 steps 3-4) — known SKU creates stock
// movements, unknown SKU is saved with no variant plus a sync_problems
// row, a sale that pushes on_hand negative sets stock_problem, and
// orders/cancelled restocks exactly once. Runs against the real linked
// Supabase dev project (see store-isolation.integration.test.ts for
// why this isn't mocked); skips quietly if .env.local isn't present.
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

describe.skipIf(!hasEnv)("shopify webhook: order create/cancel processing", () => {
  let admin: SupabaseClient;
  let store: { id: string };
  let location: { id: string };
  let variant: { id: string };

  beforeAll(async () => {
    admin = createClient(url!, serviceKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: s } = await admin
      .from("stores")
      .insert({ name: "Webhook Invariant Store", short_code: "WHI" })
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
      .insert({ store_id: store.id, name: "Webhook Invariant Shoe" })
      .select()
      .single();

    const { data: v } = await admin
      .from("variants")
      .insert({
        store_id: store.id,
        product_id: product!.id,
        color: "Black",
        size: "40",
        sku: "WHI000001",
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
      p_qty_change: 2,
      p_reason: "initial_import",
      p_ref_type: "import",
      p_ref_id: null,
      p_note: "seed",
      p_created_by: null as unknown as string,
    });
  }, 30000);

  afterAll(async () => {
    if (!hasEnv) return;
    await admin.from("order_status_history").delete().eq("store_id", store.id);
    await admin.from("online_order_lines").delete().eq("store_id", store.id);
    await admin.from("online_orders").delete().eq("store_id", store.id);
    await admin.from("sync_problems").delete().eq("store_id", store.id);
    await admin.from("customers").delete().eq("store_id", store.id);
    await admin.from("stock_movements").delete().eq("store_id", store.id);
    await admin.from("stock_levels").delete().eq("store_id", store.id);
    await admin.from("variants").delete().eq("store_id", store.id);
    await admin.from("products").delete().eq("store_id", store.id);
    await admin.from("locations").delete().eq("store_id", store.id);
    await admin.from("stores").delete().eq("id", store.id);
  }, 30000);

  it("known SKU: creates the order, matches the variant, and moves stock", async () => {
    const { processOrderCreate } = await import("@/lib/shopify-orders");

    const orderId = await processOrderCreate(store.id, {
      id: "wh-order-1",
      name: "#2001",
      phone: "0312-3456789",
      customer: { first_name: "Ali", last_name: "Khan" },
      shipping_address: { address1: "123 Main St", city: "Karachi" },
      total_price: "2000.00",
      subtotal_price: "2000.00",
      line_items: [{ id: "li-1", sku: "WHI000001", title: "Black / 40", quantity: 1, price: "2000.00" }],
    });

    expect(orderId).not.toBeNull();

    const { data: order } = await admin
      .from("online_orders")
      .select("status, stock_problem, phone_normalized, customer_id")
      .eq("id", orderId!)
      .single();
    expect(order!.status).toBe("pending");
    expect(order!.stock_problem).toBe(false);
    expect(order!.phone_normalized).toBe("03123456789");
    expect(order!.customer_id).not.toBeNull();

    const { data: lines } = await admin
      .from("online_order_lines")
      .select("variant_id")
      .eq("order_id", orderId!);
    expect(lines![0].variant_id).toBe(variant.id);

    const { data: level } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id)
      .single();
    expect(level!.on_hand).toBe(1); // seeded 2, sold 1
  });

  it("unknown SKU: line saved without a variant and a sync_problems row is written", async () => {
    const { processOrderCreate } = await import("@/lib/shopify-orders");

    const orderId = await processOrderCreate(store.id, {
      id: "wh-order-2",
      name: "#2002",
      phone: "03001234567",
      total_price: "1500.00",
      line_items: [{ id: "li-2", sku: "DOES-NOT-EXIST", title: "Mystery", quantity: 1, price: "1500.00" }],
    });

    const { data: lines } = await admin
      .from("online_order_lines")
      .select("variant_id, sku")
      .eq("order_id", orderId!);
    expect(lines![0].variant_id).toBeNull();

    const { data: problems } = await admin
      .from("sync_problems")
      .select("reason")
      .eq("store_id", store.id)
      .is("variant_id", null);
    expect(problems!.some((p) => p.reason.includes("DOES-NOT-EXIST"))).toBe(true);
  });

  it("a sale that pushes on_hand negative sets stock_problem", async () => {
    const { processOrderCreate } = await import("@/lib/shopify-orders");

    // Only 1 left after the first test's sale; sell 5 to force negative.
    const orderId = await processOrderCreate(store.id, {
      id: "wh-order-3",
      name: "#2003",
      phone: "03001112233",
      total_price: "10000.00",
      line_items: [{ id: "li-3", sku: "WHI000001", title: "Black / 40", quantity: 5, price: "2000.00" }],
    });

    const { data: order } = await admin
      .from("online_orders")
      .select("stock_problem")
      .eq("id", orderId!)
      .single();
    expect(order!.stock_problem).toBe(true);
  });

  it("D1 duplicate: same phone and a shared variant within 72h marks the newer order duplicate", async () => {
    const { processOrderCreate } = await import("@/lib/shopify-orders");

    const firstId = await processOrderCreate(store.id, {
      id: "wh-dup-d1-1",
      name: "#3001",
      phone: "03011112222",
      shipping_address: { address1: "First address, somewhere far", city: "Karachi" },
      total_price: "2000.00",
      line_items: [{ id: "li-d1-1", sku: "WHI000001", title: "Black / 40", quantity: 1, price: "2000.00" }],
    });

    const secondId = await processOrderCreate(store.id, {
      id: "wh-dup-d1-2",
      name: "#3002",
      phone: "0301-1112222", // same number, different formatting
      shipping_address: { address1: "Totally different address here", city: "Lahore" },
      total_price: "9999.00", // different total on purpose — D1 doesn't care
      line_items: [{ id: "li-d1-2", sku: "WHI000001", title: "Black / 40", quantity: 1, price: "9999.00" }],
    });

    const { data: second } = await admin
      .from("online_orders")
      .select("status, duplicate_of")
      .eq("id", secondId!)
      .single();
    expect(second!.status).toBe("duplicate");
    expect(second!.duplicate_of).toBe(firstId);
  });

  it("D2 duplicate: same phone, same total, same normalized address within 24h, no shared variant", async () => {
    const { processOrderCreate } = await import("@/lib/shopify-orders");

    const firstId = await processOrderCreate(store.id, {
      id: "wh-dup-d2-1",
      name: "#3003",
      phone: "03022223333",
      shipping_address: { address1: "House  7,   Block B", city: "Karachi" },
      total_price: "1500.00",
      line_items: [{ id: "li-d2-1", sku: "DOES-NOT-EXIST-D2", title: "Mystery", quantity: 1, price: "1500.00" }],
    });

    const secondId = await processOrderCreate(store.id, {
      id: "wh-dup-d2-2",
      name: "#3004",
      phone: "03022223333",
      shipping_address: { address1: "house 7, block b" }, // same once normalized (case/spacing)
      total_price: "1500.00",
      line_items: [{ id: "li-d2-2", sku: "ALSO-DOES-NOT-EXIST", title: "Other Mystery", quantity: 1, price: "1500.00" }],
    });

    const { data: second } = await admin
      .from("online_orders")
      .select("status, duplicate_of")
      .eq("id", secondId!)
      .single();
    expect(second!.status).toBe("duplicate");
    expect(second!.duplicate_of).toBe(firstId);
  });

  it("a high fake score (invalid phone + short address + test name) sets status to fake", async () => {
    const { processOrderCreate } = await import("@/lib/shopify-orders");

    const orderId = await processOrderCreate(store.id, {
      id: "wh-fake-1",
      name: "#3005",
      phone: "notaphone",
      customer: { first_name: "test" },
      shipping_address: { address1: "short" },
      total_price: "2000.00",
      line_items: [{ id: "li-fake-1", sku: "WHI000001", title: "Black / 40", quantity: 1, price: "2000.00" }],
    });

    const { data: order } = await admin
      .from("online_orders")
      .select("status, fake_score, fake_reasons")
      .eq("id", orderId!)
      .single();
    expect(order!.status).toBe("fake");
    expect(order!.fake_score).toBeGreaterThanOrEqual(60);
    expect(order!.fake_reasons).toContain("Phone is not a valid Pakistani mobile number");
  });

  it("orders/cancelled restocks exactly once, even if called twice", async () => {
    const { processOrderCreate, processOrderCancelled } = await import("@/lib/shopify-orders");

    await processOrderCreate(store.id, {
      id: "wh-order-4",
      name: "#2004",
      phone: "03005556677",
      total_price: "2000.00",
      line_items: [{ id: "li-4", sku: "WHI000001", title: "Black / 40", quantity: 1, price: "2000.00" }],
    });

    const { data: onHandAfterSale } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id)
      .single();

    await processOrderCancelled(store.id, "wh-order-4");
    await processOrderCancelled(store.id, "wh-order-4"); // repeat delivery

    const { data: onHandAfterCancel } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id)
      .single();
    expect(onHandAfterCancel!.on_hand).toBe(onHandAfterSale!.on_hand + 1);

    const { data: order } = await admin
      .from("online_orders")
      .select("status")
      .eq("store_id", store.id)
      .eq("shopify_order_id", "wh-order-4")
      .single();
    expect(order!.status).toBe("cancelled");
  });
});
