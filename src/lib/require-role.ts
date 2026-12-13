import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

type StoreRole = Database["public"]["Enums"]["store_role"];

/**
 * Confirms the signed-in user has one of the given roles in this store
 * (or is a bbp_admin, via has_role's own service_role-style bypass —
 * see is_member/has_role in the DB). Throws otherwise.
 */
export async function requireRole(storeId: string, roles: StoreRole[]): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("has_role", {
    p_store_id: storeId,
    p_roles: roles,
  });

  if (error || !data) {
    throw new Error("You don't have permission to do this.");
  }
}
