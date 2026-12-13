import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizePhonePK } from "@/lib/normalize-phone-pk";
import { computeFakeScore } from "@/lib/fake-score";
import type { Database } from "@/lib/supabase/database.types";

type Admin = SupabaseClient<Database>;

// apply_stock_movement/set_online_order_status take a nullable uuid
// column for created_by/changed_by (system-triggered actions have no
// signed-in user), but supabase-js's generated Args type marks the
// parameter as a required `string` since the Postgres function has
// no DEFAULT — PostgREST still accepts and stores a real SQL NULL.
const SYSTEM_USER_ID = null as unknown as string;

// Minimal shape of a Shopify order webhook payload (SPEC §7.4) — only
// the fields TillOrbit actually reads. Shopify's real payload has many
// more fields; everything else is ignored.
export type ShopifyOrderPayload = {
  id: number | string;
  name?: string;
  order_number?: number | string;
  phone?: string | null;
  customer?: { first_name?: string | null; last_name?: string | null; phone?: string | null } | null;
  shipping_address?: { address1?: string | null; city?: string | null; phone?: string | null } | null;
  payment_gateway_names?: string[];
  subtotal_price?: string;
  total_shipping_price_set?: { shop_money?: { amount?: string } };
  total_discounts?: string;
  total_price?: string;
  created_at?: string;
  line_items?: {
    id: number | string;
    sku?: string | null;
    title?: string;
    quantity: number;
    price?: string;
  }[];
};

function toInt(amount: string | undefined): number {
  if (!amount) return 0;
  // Shopify sends decimal strings e.g. "2500.00" — PKR has no paisa.
  return Math.round(Number(amount));
}

function pickPhone(order: ShopifyOrderPayload): string {
  return order.phone || order.customer?.phone || order.shipping_address?.phone || "";
}

function pickPaymentType(order: ShopifyOrderPayload): "cod" | "prepaid" {
  const gateways = (order.payment_gateway_names ?? []).join(" ").toLowerCase();
  return gateways.includes("cash on delivery") || gateways.includes("cod") ? "cod" : "prepaid";
}

async function findOrCreateCustomer(admin: Admin, storeId: string, order: ShopifyOrderPayload) {
  const phoneRaw = pickPhone(order);
  const normalized = normalizePhonePK(phoneRaw);
  // customers.phone_normalized is the unique key per store and cannot
  // be null; when the phone doesn't normalize to a valid PK mobile we
  // still need a stable key to match repeat orders from the same
  // (bad) number against each other, so fall back to its digits.
  const customerKey = normalized ?? (phoneRaw.replace(/\D/g, "") || "unknown");
  const name = [order.customer?.first_name, order.customer?.last_name].filter(Boolean).join(" ");

  const { data: existing } = await admin
    .from("customers")
    .select("id, blacklisted, refused_count, returned_count")
    .eq("store_id", storeId)
    .eq("phone_normalized", customerKey)
    .maybeSingle();
  if (existing) return existing;

  const { data: created } = await admin
    .from("customers")
    .insert({
      store_id: storeId,
      name,
      phone_normalized: customerKey,
      phone_raw: phoneRaw,
      city: order.shipping_address?.city ?? "",
      address: order.shipping_address?.address1 ?? "",
    })
    .select("id, blacklisted, refused_count, returned_count")
    .single();
  return created!;
}

function normalizeAddress(address: string): string {
  return address.toLowerCase().trim().replace(/\s+/g, " ");
}

/**
 * SPEC §8.3 — compares the new order against this store's other orders
 * from the last 72 hours that aren't cancelled: D1 (same phone and at
 * least one same variant) or D2 (same phone, same total, same
 * normalized address, within 24h). No phone to match on -> never a
 * duplicate. Returns the older order's id, or null.
 */
async function findDuplicateOrder(
  admin: Admin,
  storeId: string,
  excludeOrderId: string,
  phoneNormalized: string | null,
  total: number,
  address: string,
  variantIds: string[],
): Promise<string | null> {
  if (!phoneNormalized) return null;

  const since72h = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const { data: candidates } = await admin
    .from("online_orders")
    .select("id, total, address, created_at, online_order_lines(variant_id)")
    .eq("store_id", storeId)
    .eq("phone_normalized", phoneNormalized)
    .neq("status", "cancelled")
    .neq("id", excludeOrderId)
    .gte("created_at", since72h);

  const normalizedAddress = normalizeAddress(address);

  for (const candidate of candidates ?? []) {
    const candidateVariantIds = (candidate.online_order_lines ?? [])
      .map((l) => l.variant_id)
      .filter((id): id is string => id !== null);
    if (candidateVariantIds.some((id) => variantIds.includes(id))) {
      return candidate.id;
    }
    if (
      candidate.created_at >= since24h &&
      candidate.total === total &&
      normalizeAddress(candidate.address) === normalizedAddress
    ) {
      return candidate.id;
    }
  }
  return null;
}

async function matchVariant(admin: Admin, storeId: string, sku: string | null | undefined) {
  if (!sku) return null;
  const { data: bySku } = await admin
    .from("variants")
    .select("id")
    .eq("store_id", storeId)
    .eq("sku", sku)
    .maybeSingle();
  if (bySku) return bySku.id;

  const { data: byBarcode } = await admin
    .from("variant_barcodes")
    .select("variant_id")
    .eq("store_id", storeId)
    .eq("code", sku)
    .maybeSingle();
  return byBarcode?.variant_id ?? null;
}

/**
 * SPEC §7.4 step 3 (`orders/create`), including the §8.3 duplicate
 * check and §8.4 fake score (BUILD_PLAN task 7.3).
 */
export async function processOrderCreate(storeId: string, order: ShopifyOrderPayload) {
  const admin = createAdminClient();

  const { data: store } = await admin
    .from("stores")
    .select("fake_score_threshold, high_cod_amount")
    .eq("id", storeId)
    .single();

  const { data: location } = await admin
    .from("locations")
    .select("id")
    .eq("store_id", storeId)
    .eq("is_default", true)
    .maybeSingle();

  const customer = await findOrCreateCustomer(admin, storeId, order);
  const phoneRaw = pickPhone(order);
  const phoneNormalized = normalizePhonePK(phoneRaw);
  const address = order.shipping_address?.address1 ?? "";
  const total = toInt(order.total_price);
  const customerName = [order.customer?.first_name, order.customer?.last_name]
    .filter(Boolean)
    .join(" ");

  const { data: onlineOrder } = await admin
    .from("online_orders")
    .upsert(
      {
        store_id: storeId,
        shopify_order_id: String(order.id),
        order_number: order.name ?? String(order.order_number ?? order.id),
        customer_id: customer.id,
        customer_name: customerName,
        phone_raw: phoneRaw,
        phone_normalized: phoneNormalized,
        address,
        city: order.shipping_address?.city ?? "",
        payment_type: pickPaymentType(order),
        subtotal: toInt(order.subtotal_price),
        shipping: toInt(order.total_shipping_price_set?.shop_money?.amount),
        discount: toInt(order.total_discounts),
        total,
        status: "pending",
        shopify_created_at: order.created_at ?? null,
      },
      { onConflict: "store_id,shopify_order_id", ignoreDuplicates: true },
    )
    .select("id")
    .maybeSingle();
  if (!onlineOrder) return null; // already existed (duplicate webhook delivery)

  let stockProblem = false;
  const matchedVariantIds: string[] = [];
  let maxLineQty = 0;

  for (const line of order.line_items ?? []) {
    const variantId = await matchVariant(admin, storeId, line.sku);
    maxLineQty = Math.max(maxLineQty, line.quantity);

    await admin.from("online_order_lines").insert({
      store_id: storeId,
      order_id: onlineOrder.id,
      variant_id: variantId,
      shopify_line_item_id: String(line.id),
      sku: line.sku ?? "",
      title: line.title ?? "",
      qty: line.quantity,
      unit_price: toInt(line.price),
    });

    if (!variantId) {
      await admin.from("sync_problems").insert({
        store_id: storeId,
        variant_id: null,
        reason: `Online order ${order.name ?? order.id}: SKU "${line.sku ?? ""}" not found — line saved without a linked variant.`,
      });
      continue;
    }
    matchedVariantIds.push(variantId);

    if (!location) continue;

    await admin.rpc("apply_stock_movement", {
      p_store_id: storeId,
      p_variant_id: variantId,
      p_location_id: location.id,
      p_qty_change: -line.quantity,
      p_reason: "online_sale",
      p_ref_type: "online_order",
      p_ref_id: onlineOrder.id,
      p_note: `Online order ${order.name ?? order.id}`,
      p_created_by: SYSTEM_USER_ID,
    });

    const { data: level } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variantId)
      .eq("location_id", location.id)
      .maybeSingle();
    if (level && level.on_hand < 0) stockProblem = true;
  }

  const duplicateOf = await findDuplicateOrder(
    admin,
    storeId,
    onlineOrder.id,
    phoneNormalized,
    total,
    address,
    matchedVariantIds,
  );

  const { score: fakeScore, reasons: fakeReasons } = computeFakeScore({
    phoneNormalized,
    blacklisted: customer.blacklisted,
    refusedOrReturnedCount: customer.refused_count + customer.returned_count,
    customerName,
    address,
    maxLineQty,
    paymentType: pickPaymentType(order),
    total,
    highCodAmount: store?.high_cod_amount ?? 25000,
  });

  const finalStatus = duplicateOf
    ? "duplicate"
    : fakeScore >= (store?.fake_score_threshold ?? 60)
      ? "fake"
      : "pending";

  await admin
    .from("online_orders")
    .update({
      status: finalStatus,
      duplicate_of: duplicateOf,
      fake_score: fakeScore,
      fake_reasons: fakeReasons,
      stock_problem: stockProblem,
    })
    .eq("id", onlineOrder.id);

  return onlineOrder.id;
}

/**
 * SPEC §7.4 step 4 (`orders/cancelled`): restock once, only if the
 * order isn't already cancelled.
 */
export async function processOrderCancelled(storeId: string, shopifyOrderId: string | number) {
  const admin = createAdminClient();

  const { data: order } = await admin
    .from("online_orders")
    .select("id, status")
    .eq("store_id", storeId)
    .eq("shopify_order_id", String(shopifyOrderId))
    .maybeSingle();
  if (!order || order.status === "cancelled") return;

  const { data: location } = await admin
    .from("locations")
    .select("id")
    .eq("store_id", storeId)
    .eq("is_default", true)
    .maybeSingle();

  const { data: lines } = await admin
    .from("online_order_lines")
    .select("variant_id, qty")
    .eq("order_id", order.id);

  if (location) {
    for (const line of lines ?? []) {
      if (!line.variant_id) continue;
      await admin.rpc("apply_stock_movement", {
        p_store_id: storeId,
        p_variant_id: line.variant_id,
        p_location_id: location.id,
        p_qty_change: line.qty,
        p_reason: "online_cancel_restock",
        p_ref_type: "online_order",
        p_ref_id: order.id,
        p_note: "Order cancelled on Shopify",
        p_created_by: SYSTEM_USER_ID,
      });
    }
  }

  // Shopify's own cancellation is authoritative regardless of our
  // current status (short of already-cancelled, checked above), so
  // always pass override=true; set_online_order_status only actually
  // uses override behaviour (and audits it) when the transition isn't
  // already in the normal §8.2 table.
  await admin.rpc("set_online_order_status", {
    p_order_id: order.id,
    p_to_status: "cancelled",
    p_changed_by: SYSTEM_USER_ID,
    p_note: "Cancelled on Shopify",
    p_override: true,
  });
}

/**
 * SPEC §7.4 step 5 (`orders/updated`): address/phone/notes only, never
 * moves status backwards automatically.
 */
export async function processOrderUpdated(storeId: string, order: ShopifyOrderPayload) {
  const admin = createAdminClient();
  const phoneRaw = pickPhone(order);

  await admin
    .from("online_orders")
    .update({
      phone_raw: phoneRaw,
      phone_normalized: normalizePhonePK(phoneRaw),
      address: order.shipping_address?.address1 ?? "",
      city: order.shipping_address?.city ?? "",
    })
    .eq("store_id", storeId)
    .eq("shopify_order_id", String(order.id));
}
