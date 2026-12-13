"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { requireRole } from "@/lib/require-role";
import { ALLOWED_TRANSITIONS, type OnlineOrderStatus } from "@/lib/online-order-status";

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
