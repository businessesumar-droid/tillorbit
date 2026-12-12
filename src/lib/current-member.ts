import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import type { Database } from "./supabase/database.types";

type StoreRole = Database["public"]["Enums"]["store_role"];

export type CurrentMember = {
  storeId: string;
  storeName: string;
  role: StoreRole | null;
  isBbpAdmin: boolean;
};

/**
 * Resolves who is signed in, which store they're currently in, their
 * role there (if any — a bbp_admin may open a store they don't belong
 * to), and whether they're a bbp_admin. Used to decide what the sidebar
 * shows. Returns null if there is no current store.
 */
export async function getCurrentMember(): Promise<CurrentMember | null> {
  const storeId = await getCurrentStoreId();
  if (!storeId) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: store }, { data: membership }, { data: profile }] =
    await Promise.all([
      supabase.from("stores").select("name").eq("id", storeId).maybeSingle(),
      supabase
        .from("store_members")
        .select("role")
        .eq("store_id", storeId)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("is_bbp_admin")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

  return {
    storeId,
    storeName: store?.name ?? "Store",
    role: membership?.role ?? null,
    isBbpAdmin: profile?.is_bbp_admin ?? false,
  };
}
