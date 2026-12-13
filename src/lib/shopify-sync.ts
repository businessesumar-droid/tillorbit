import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getShopifyAccessToken, pushShopifyInventory } from "@/lib/shopify";

// SPEC.md §7.2: retry with backoff (1, 2, 5, 10, 30 min), then after 5
// failures write a sync_problems row.
const BACKOFF_MINUTES = [1, 2, 5, 10, 30];

/**
 * Processes due push_stock jobs from sync_queue: pushes each variant's
 * current on_hand to Shopify as its "available" quantity (clamped to 0
 * if negative, per SPEC §7.2 edge case 25). Called either by the
 * secure cron endpoint (all stores) or a manual "push now" button
 * (one store) — see callers.
 */
export async function processSyncQueue(options: { storeId?: string; limit?: number } = {}) {
  const admin = createAdminClient();
  const limit = options.limit ?? 20;

  let query = admin
    .from("sync_queue")
    .select("id, store_id, variant_id, attempts")
    .eq("status", "pending")
    .lte("run_after", new Date().toISOString())
    .order("run_after")
    .limit(limit);
  if (options.storeId) query = query.eq("store_id", options.storeId);

  const { data: jobs } = await query;
  const results: { jobId: string; success: boolean; error?: string }[] = [];

  for (const job of jobs ?? []) {
    const { data: connection } = await admin
      .from("shopify_connections")
      .select("shop_domain, client_id, shopify_location_id, status")
      .eq("store_id", job.store_id)
      .maybeSingle();

    if (!connection || !connection.shopify_location_id) {
      results.push({ jobId: job.id, success: false, error: "not connected" });
      continue;
    }

    const { data: variant } = await admin
      .from("variants")
      .select("shopify_inventory_item_id")
      .eq("id", job.variant_id)
      .maybeSingle();
    const { data: level } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", job.variant_id)
      .maybeSingle();

    if (!variant?.shopify_inventory_item_id) {
      // No longer linked — nothing to push; drop the job quietly.
      await admin.from("sync_queue").update({ status: "done" }).eq("id", job.id);
      continue;
    }

    const { data: clientSecret } = await admin.rpc("get_shopify_client_secret", {
      p_store_id: job.store_id,
    });

    let pushResult: { success: boolean; error?: string };
    try {
      const { accessToken } = await getShopifyAccessToken(
        connection.shop_domain,
        connection.client_id,
        clientSecret!,
      );
      pushResult = await pushShopifyInventory(
        connection.shop_domain,
        accessToken,
        variant.shopify_inventory_item_id,
        connection.shopify_location_id,
        level?.on_hand ?? 0,
        job.id, // stable per job -> safe to retry with the same key
      );
    } catch (err) {
      pushResult = { success: false, error: err instanceof Error ? err.message : "unknown" };
    }

    if (pushResult.success) {
      await admin.from("sync_queue").update({ status: "done" }).eq("id", job.id);
      results.push({ jobId: job.id, success: true });
      continue;
    }

    const attempts = job.attempts + 1;
    if (attempts >= 5) {
      await admin
        .from("sync_queue")
        .update({ status: "failed", attempts, last_error: pushResult.error })
        .eq("id", job.id);
      await admin.from("sync_problems").insert({
        store_id: job.store_id,
        variant_id: job.variant_id,
        our_qty: level?.on_hand ?? 0,
        reason: "push_failed",
      });
    } else {
      const backoffMinutes = BACKOFF_MINUTES[attempts - 1] ?? 30;
      await admin
        .from("sync_queue")
        .update({
          attempts,
          last_error: pushResult.error,
          run_after: new Date(Date.now() + backoffMinutes * 60000).toISOString(),
        })
        .eq("id", job.id);
    }
    results.push({ jobId: job.id, success: false, error: pushResult.error });
  }

  return results;
}
