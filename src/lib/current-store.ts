import "server-only";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export const CURRENT_STORE_COOKIE = "tillorbit_store_id";

/**
 * Reads the current-store cookie and re-checks (via RLS, through
 * is_member()) that the signed-in user still belongs to that store.
 * Never trusts the cookie value alone — every server action must call
 * this instead of reading the cookie directly (SPEC.md §3.5).
 */
export async function getCurrentStoreId(): Promise<string | null> {
  const cookieStore = await cookies();
  const storeId = cookieStore.get(CURRENT_STORE_COOKIE)?.value;
  if (!storeId) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("stores")
    .select("id")
    .eq("id", storeId)
    .maybeSingle();

  if (error || !data) return null;
  return data.id;
}

export async function setCurrentStoreCookie(storeId: string) {
  const cookieStore = await cookies();
  cookieStore.set(CURRENT_STORE_COOKIE, storeId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
}

export async function clearCurrentStoreCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(CURRENT_STORE_COOKIE);
}
