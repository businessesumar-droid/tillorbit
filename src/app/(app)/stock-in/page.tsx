import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { StockInForm } from "./stock-in-form";

export default async function StockInPage({
  searchParams,
}: {
  searchParams: Promise<{ variantIds?: string }>;
}) {
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const { variantIds } = await searchParams;

  const supabase = await createClient();
  const { data: variants } = await supabase
    .from("variants")
    .select("id, sku, color, size, cost_price, products(name), variant_barcodes(code)")
    .eq("store_id", storeId)
    .eq("status", "active")
    .order("sku");

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-xl font-semibold">Stock in — receive stock</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Use this when new stock arrives from a supplier. Search or scan each item to add it to
          your stock count, then print labels for it.
        </p>
      </div>
      <StockInForm
        variants={(variants ?? []).map((v) => ({
          id: v.id,
          sku: v.sku,
          color: v.color,
          size: v.size,
          costPrice: v.cost_price,
          productName: v.products?.name ?? "",
          barcodes: v.variant_barcodes.map((b) => b.code),
        }))}
        initialVariantIds={variantIds ? variantIds.split(",").filter(Boolean) : undefined}
      />
    </main>
  );
}
