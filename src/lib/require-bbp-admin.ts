import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * Confirms the signed-in user is a BBP admin. Defense in depth: BBP
 * Admin server actions also use the admin (service-role) client to
 * invite users, which bypasses RLS entirely — so this explicit check
 * is the only thing stopping a non-admin from calling them.
 */
export async function requireBbpAdmin(): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error("Not signed in.");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_bbp_admin")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!profile?.is_bbp_admin) {
    throw new Error("Only a BBP admin can do this.");
  }
}
