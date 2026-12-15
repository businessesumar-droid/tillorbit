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
  const [{ data: variants }, { data: store }] = await Promise.all([
    supabase
      .from("variants")
      .select(
        "id, sku, color, size, cost_price, product_id, products(name, unit_of_measure), variant_barcodes(code)",
      )
      .eq("store_id", storeId)
      .eq("status", "active")
      .order("sku"),
    supabase
      .from("stores")
      .select("default_stock_in_product_id")
      .eq("id", storeId)
      .maybeSingle(),
  ]);

  // If nothing was passed in explicitly (e.g. from a product's "Stock
  // in now" button), fall back to the store's own default product —
  // set in Settings so a warehouse worker who always receives the
  // same thing isn't forced to search for it every time.
  const defaultVariantIds = (variants ?? [])
    .filter((v) => v.product_id === store?.default_stock_in_product_id)
    .map((v) => v.id);
  const effectiveInitialVariantIds = variantIds
    ? variantIds.split(",").filter(Boolean)
    : defaultVariantIds.length > 0
      ? defaultVariantIds
      : undefined;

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
          unitOfMeasure: v.products?.unit_of_measure ?? "piece",
          barcodes: v.variant_barcodes.map((b) => b.code),
        }))}
        initialVariantIds={effectiveInitialVariantIds}
      />
    </main>
  );
}
