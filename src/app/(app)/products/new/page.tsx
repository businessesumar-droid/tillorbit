import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { VariantBuilder } from "./variant-builder";

export default async function NewProductPage() {
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();
  const { data: categories } = await supabase
    .from("categories")
    .select("id, name")
    .eq("store_id", storeId)
    .order("name");

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <h1 className="text-xl font-semibold">New product</h1>
      <VariantBuilder categories={categories ?? []} />
    </main>
  );
}
