import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "./supabase/database.types";

/**
 * Writes one audit_log row (SPEC.md §4.6: price change, product edit,
 * user/role change, settings change, discount approval, stock
 * adjustment, status override, blacklist change, register close, BBP
 * admin login-as-different-store). Audit rows are never updated or
 * deleted — call this once per change, after the change succeeds.
 */
export async function writeAuditLog(
  supabase: SupabaseClient<Database>,
  entry: {
    storeId: string;
    userId: string | null;
    action: string;
    entity: string;
    entityId?: string | null;
    before?: Json | null;
    after?: Json | null;
  },
) {
  await supabase.from("audit_log").insert({
    store_id: entry.storeId,
    user_id: entry.userId,
    action: entry.action,
    entity: entry.entity,
    entity_id: entry.entityId ?? null,
    before: entry.before ?? null,
    after: entry.after ?? null,
  });
}
