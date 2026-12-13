"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStoreId } from "@/lib/current-store";
import { processSyncQueue } from "@/lib/shopify-sync";

export async function pushOurNumber(variantId: string) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  const admin = createAdminClient();
  await admin.from("sync_queue").insert({
    store_id: storeId,
    variant_id: variantId,
    kind: "push_stock",
    status: "pending",
  });

  await processSyncQueue({ storeId });
  revalidatePath("/sync-problems");
  return { success: true };
}

export async function markResolved(problemId: string, resolution: string) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("sync_problems")
    .update({ resolved_at: new Date().toISOString(), resolution })
    .eq("id", problemId)
    .eq("store_id", storeId);

  if (error) return { error: "Could not mark resolved." };
  revalidatePath("/sync-problems");
  return { success: true };
}
