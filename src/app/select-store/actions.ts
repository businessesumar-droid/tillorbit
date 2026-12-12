"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { setCurrentStoreCookie } from "@/lib/current-store";

export async function selectStore(formData: FormData) {
  const storeId = String(formData.get("storeId") ?? "");
  if (!storeId) {
    return { error: "Please choose a store." };
  }

  // RLS (is_member) only returns this row if the user is really allowed
  // in this store, or is a bbp_admin — never trust the posted id alone.
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("stores")
    .select("id")
    .eq("id", storeId)
    .maybeSingle();

  if (error || !data) {
    return { error: "You do not have access to that store." };
  }

  await setCurrentStoreCookie(data.id);
  redirect("/");
}
