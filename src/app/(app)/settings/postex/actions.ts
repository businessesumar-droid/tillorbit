"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStoreId } from "@/lib/current-store";
import { requireStoreOwner } from "@/lib/require-store-owner";

export async function connectPostEx(formData: FormData) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };
  await requireStoreOwner(storeId);

  const merchantToken = String(formData.get("merchantToken") ?? "").trim();
  if (!merchantToken) return { error: "Enter your PostEx merchant API token." };

  const admin = createAdminClient();
  const { data: secretId, error: vaultErr } = await admin.rpc("create_postex_vault_secret", {
    p_secret: merchantToken,
    p_description: `postex-${storeId}`,
  });
  if (vaultErr) return { error: "Could not save the token securely." };

  const { error: upsertErr } = await admin.from("postex_connections").upsert(
    {
      store_id: storeId,
      merchant_token_ref: secretId,
      status: "connected",
      last_error: null,
      connected_at: new Date().toISOString(),
    },
    { onConflict: "store_id" },
  );
  if (upsertErr) return { error: "Could not save the connection." };

  revalidatePath("/settings/postex");
  return { success: true };
}
