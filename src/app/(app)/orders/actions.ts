"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStoreId } from "@/lib/current-store";
import { requireRole } from "@/lib/require-role";
import { ALLOWED_TRANSITIONS, type OnlineOrderStatus } from "@/lib/online-order-status";
import { bookPostExOrder, PostExApiError } from "@/lib/postex";

const ORDER_ROLES = ["owner", "manager", "order_agent"] as const;

async function requireOrderRoleAndGetOrderStoreId(orderId: string) {
  const storeId = await getCurrentStoreId();
  if (!storeId) throw new Error("No current store.");
  await requireRole(storeId, [...ORDER_ROLES]);

  const admin = createAdminClient();
  const { data: order } = await admin
    .from("online_orders")
    .select("store_id, status")
    .eq("id", orderId)
    .single();
  if (!order || order.store_id !== storeId) {
    throw new Error("Order not found in this store.");
  }
  return order;
}

/**
 * Bulk status change (SPEC §5.13). Only allows transitions already in
 * the §8.2 table — same rule the database enforces, checked here too
 * so a bad bulk pick fails with one clear message instead of N partial
 * RPC errors.
 */
export async function bulkChangeOrderStatus(
  orderIds: string[],
  fromStatus: OnlineOrderStatus,
  toStatus: OnlineOrderStatus,
): Promise<{ error: string } | { success: true; changed: number }> {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };
  await requireRole(storeId, ["owner", "manager", "order_agent"]);

  if (!ALLOWED_TRANSITIONS[fromStatus].includes(toStatus)) {
    return { error: `Cannot change ${fromStatus} orders to ${toStatus}.` };
  }
  if (orderIds.length === 0) return { error: "No orders selected." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let changed = 0;
  for (const orderId of orderIds) {
    const { error } = await supabase.rpc("set_online_order_status", {
      p_order_id: orderId,
      p_to_status: toStatus,
      p_changed_by: user!.id,
    });
    if (!error) changed += 1;
  }

  revalidatePath("/orders");
  return { success: true, changed };
}

/**
 * Single-order status change from the detail page (SPEC §5.13 "status
 * buttons (only allowed next steps)"). `with_courier` needs a tracking
 * number saved first (SPEC §8.2).
 */
export async function changeOrderStatus(
  orderId: string,
  toStatus: OnlineOrderStatus,
  returnInfo?: { received: boolean; condition: "resellable" | "damaged" },
): Promise<{ error: string } | { success: true }> {
  const order = await requireOrderRoleAndGetOrderStoreId(orderId);
  if (!ALLOWED_TRANSITIONS[order.status].includes(toStatus)) {
    return { error: `Cannot change ${order.status} orders to ${toStatus}.` };
  }

  const admin = createAdminClient();
  if (toStatus === "with_courier") {
    const { data: current } = await admin
      .from("online_orders")
      .select("tracking_no")
      .eq("id", orderId)
      .single();
    if (!current?.tracking_no) {
      return { error: "Add a tracking number before marking this order 'With courier'." };
    }
  }
  if (toStatus === "return_received" && !returnInfo) {
    return { error: "Set whether the return was received, and its condition." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.rpc("set_online_order_status", {
    p_order_id: orderId,
    p_to_status: toStatus,
    p_changed_by: user!.id,
    p_return_received: returnInfo?.received,
    p_return_condition: returnInfo?.condition,
  });
  if (error) return { error: error.message };

  revalidatePath(`/orders/${orderId}`);
  revalidatePath("/orders");
  return { success: true };
}

/**
 * Owner-only override to a status outside the normal §8.2 table — the
 * database requires a note and audits it; this just surfaces that
 * requirement with a clearer error before the RPC call.
 */
export async function overrideOrderStatus(
  orderId: string,
  toStatus: OnlineOrderStatus,
  note: string,
): Promise<{ error: string } | { success: true }> {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };
  await requireRole(storeId, ["owner"]);
  if (!note.trim()) return { error: "A note is required to override a status change." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.rpc("set_online_order_status", {
    p_order_id: orderId,
    p_to_status: toStatus,
    p_changed_by: user!.id,
    p_note: note,
    p_override: true,
  });
  if (error) return { error: error.message };

  revalidatePath(`/orders/${orderId}`);
  revalidatePath("/orders");
  return { success: true };
}

export async function updateOrderCourierInfo(
  orderId: string,
  courier: string,
  trackingNo: string,
): Promise<{ error: string } | { success: true }> {
  await requireOrderRoleAndGetOrderStoreId(orderId);
  const admin = createAdminClient();
  await admin
    .from("online_orders")
    .update({ courier: courier || null, tracking_no: trackingNo || null })
    .eq("id", orderId);

  revalidatePath(`/orders/${orderId}`);
  return { success: true };
}

/**
 * Books the shipment with PostEx (SPEC_POSTEX.md §3), triggered from
 * Ready for pickup (SPEC §9). Saves the returned tracking number and
 * sets courier to "PostEx" on success — the order still needs the
 * normal 'With courier' status button afterward, same as a manually
 * typed tracking number.
 */
export async function bookPostExShipment(
  orderId: string,
): Promise<{ error: string } | { success: true; trackingNumber: string }> {
  const order = await requireOrderRoleAndGetOrderStoreId(orderId);
  if (order.status !== "ready_for_pickup") {
    return { error: "Book with PostEx only once the order is Ready for pickup." };
  }

  const admin = createAdminClient();
  const { data: token } = await admin.rpc("get_postex_merchant_token", { p_store_id: order.store_id });
  if (!token) return { error: "Connect PostEx in Settings first." };

  const { data: fullOrder } = await admin
    .from("online_orders")
    .select("customer_name, phone_raw, address, city, total, payment_type")
    .eq("id", orderId)
    .single();
  const { data: lines } = await admin.from("online_order_lines").select("qty").eq("order_id", orderId);
  const items = (lines ?? []).reduce((sum, l) => sum + l.qty, 0);

  let trackingNumber: string;
  try {
    const result = await bookPostExOrder(token, {
      cityName: fullOrder!.city,
      customerName: fullOrder!.customer_name,
      customerPhone: fullOrder!.phone_raw,
      deliveryAddress: fullOrder!.address,
      invoicePayment: fullOrder!.payment_type === "cod" ? fullOrder!.total : 0,
      items: items || 1,
      orderRefNumber: orderId,
    });
    trackingNumber = result.trackingNumber;
  } catch (err) {
    return { error: err instanceof PostExApiError ? err.message : "Could not book with PostEx." };
  }

  await admin
    .from("online_orders")
    .update({ courier: "PostEx", tracking_no: trackingNumber })
    .eq("id", orderId);

  revalidatePath(`/orders/${orderId}`);
  return { success: true, trackingNumber };
}

export async function updateOrderNotes(
  orderId: string,
  notes: string,
): Promise<{ error: string } | { success: true }> {
  await requireOrderRoleAndGetOrderStoreId(orderId);
  const admin = createAdminClient();
  await admin.from("online_orders").update({ notes }).eq("id", orderId);

  revalidatePath(`/orders/${orderId}`);
  return { success: true };
}

export async function setCustomerBlacklist(
  customerId: string,
  blacklisted: boolean,
  reason: string,
): Promise<{ error: string } | { success: true }> {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };
  await requireRole(storeId, [...ORDER_ROLES]);
  if (blacklisted && !reason.trim()) {
    return { error: "A reason is required to blacklist a customer." };
  }

  const supabase = await createClient();
  const { data: before } = await supabase
    .from("customers")
    .select("blacklisted, blacklist_reason")
    .eq("id", customerId)
    .single();

  const { error } = await supabase
    .from("customers")
    .update({ blacklisted, blacklist_reason: blacklisted ? reason : null })
    .eq("id", customerId);
  if (error) return { error: error.message };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  await supabase.from("audit_log").insert({
    store_id: storeId,
    user_id: user!.id,
    action: "blacklist_change",
    entity: "customer",
    entity_id: customerId,
    before,
    after: { blacklisted, blacklist_reason: blacklisted ? reason : null },
  });

  revalidatePath("/orders");
  return { success: true };
}
