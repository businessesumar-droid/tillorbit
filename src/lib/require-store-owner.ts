import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * Confirms the signed-in user is the owner of this store (or a bbp_admin).
 * Needed before any action that uses the admin client (inviting users),
 * which bypasses RLS — RLS alone would not stop a non-owner there.
 */
export async function requireStoreOwner(storeId: string): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("has_role", {
    p_store_id: storeId,
    p_roles: ["owner"],
  });

  if (error || !data) {
    throw new Error("Only the store owner can do this.");
  }
}
