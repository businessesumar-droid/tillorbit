"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { requireStoreOwner } from "@/lib/require-store-owner";

export async function completeOnboarding() {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  await requireStoreOwner(storeId);

  const supabase = await createClient();
  const { error } = await supabase
    .from("stores")
    .update({ onboarding_completed: true })
    .eq("id", storeId);

  if (error) return { error: "Could not finish setup." };
  return { success: true };
}
