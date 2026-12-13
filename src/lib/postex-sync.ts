import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { trackPostExOrder, mapPostExStatus } from "@/lib/postex";

const SYSTEM_USER_ID = null as unknown as string;

/**
 * Polls PostEx for every order currently "with_courier" via PostEx
 * (SPEC_POSTEX.md §4 — no webhook/push mechanism exists, so this has
 * to run on a schedule, same shape as the Shopify push_stock runner).
 * Moves our status forward when PostEx's status maps to one SPEC
 * §8.1 expects; never moves status backwards, and a Cancelled/Expired
 * PostEx status is left for a human (mapPostExStatus returns null for
 * those on purpose).
 */
export async function syncPostExTracking(options: { storeId?: string } = {}) {
  const admin = createAdminClient();

  let query = admin
    .from("online_orders")
    .select("id, store_id, tracking_no, status")
    .eq("courier", "PostEx")
    .eq("status", "with_courier")
    .not("tracking_no", "is", null);
  if (options.storeId) query = query.eq("store_id", options.storeId);

  const { data: orders } = await query;
  const results: { orderId: string; outcome: string }[] = [];

  for (const order of orders ?? []) {
    const { data: token } = await admin.rpc("get_postex_merchant_token", {
      p_store_id: order.store_id,
    });
    if (!token) {
      results.push({ orderId: order.id, outcome: "not connected" });
      continue;
    }

    try {
      const tracking = await trackPostExOrder(token, order.tracking_no!);
      const mapped = mapPostExStatus(tracking.status);
      if (!mapped || mapped === order.status) {
        results.push({ orderId: order.id, outcome: `unchanged (${tracking.status})` });
        continue;
      }

      await admin.rpc("set_online_order_status", {
        p_order_id: order.id,
        p_to_status: mapped,
        p_changed_by: SYSTEM_USER_ID,
        p_note: `PostEx status: ${tracking.status}`,
      });
      results.push({ orderId: order.id, outcome: `updated to ${mapped}` });
    } catch (err) {
      results.push({
        orderId: order.id,
        outcome: `error: ${err instanceof Error ? err.message : "unknown"}`,
      });
    }
  }

  return results;
}
