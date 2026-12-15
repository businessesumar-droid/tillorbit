import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { OnboardingWizard } from "./onboarding-wizard";

export default async function OnboardingPage() {
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();
  const { data: isOwner } = await supabase.rpc("has_role", {
    p_store_id: storeId,
    p_roles: ["owner"],
  });
  if (!isOwner) redirect("/");

  const { data: store } = await supabase
    .from("stores")
    .select("name, address, phone, onboarding_completed")
    .eq("id", storeId)
    .maybeSingle();
  if (!store) redirect("/");
  if (store.onboarding_completed) redirect("/");

  return (
    <OnboardingWizard
      storeId={storeId}
      storeName={store.name}
      initialAddress={store.address ?? ""}
      initialPhone={store.phone ?? ""}
    />
  );
}
