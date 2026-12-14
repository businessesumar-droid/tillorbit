import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { formatPKR } from "@/lib/format-pkr";
import { FormButton } from "@/components/form-button";

export default async function StockPage({
  searchParams,
}: {
  searchParams: Promise<{ lowStock?: string; zero?: string; negative?: string }>;
}) {
  const params = await searchParams;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();
  const { data: store } = await supabase
    .from("stores")
    .select("low_stock_threshold")
    .eq("id", storeId)
    .maybeSingle();
  const threshold = store?.low_stock_threshold ?? 2;

  const { data: variants } = await supabase
    .from("variants")
    .select(
      "id, sku, color, size, cost_price, sale_price, products(name), stock_levels(on_hand)",
    )
    .eq("store_id", storeId)
    .eq("status", "active")
    .order("sku");

  const rows = (variants ?? []).map((v) => {
    const onHand = v.stock_levels?.[0]?.on_hand ?? 0;
    return {
      id: v.id,
      sku: v.sku,
      color: v.color,
      size: v.size,
      productName: v.products?.name ?? "",
      onHand,
      valueAtCost: onHand * v.cost_price,
      valueAtPrice: onHand * v.sale_price,
    };
  });

  const filtered = rows.filter((r) => {
    if (params.zero === "1") return r.onHand === 0;
    if (params.negative === "1") return r.onHand < 0;
    if (params.lowStock === "1") return r.onHand <= threshold;
    return true;
  });

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-xl font-semibold">Stock list</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          How many of each item you have right now, and what it is worth. Click an item to see its
          full history of every stock change.
        </p>
      </div>

      <form className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-1">
          <input type="checkbox" name="lowStock" value="1" defaultChecked={params.lowStock === "1"} />
          Low stock (≤ {threshold})
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" name="zero" value="1" defaultChecked={params.zero === "1"} />
          Zero
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" name="negative" value="1" defaultChecked={params.negative === "1"} />
          Negative
        </label>
        <FormButton className="rounded-md border px-3 py-1 hover:bg-accent">
          Filter
        </FormButton>
      </form>

      <div className="overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-muted-foreground">
            <tr>
              <th className="px-4 py-2">Product</th>
              <th className="px-4 py-2">SKU</th>
              <th className="px-4 py-2">On hand</th>
              <th className="px-4 py-2">Value (cost)</th>
              <th className="px-4 py-2">Value (price)</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="px-4 py-2">
                  <Link href={`/stock/${r.id}`} className="hover:underline">
                    {r.productName} — {r.color} / {r.size}
                  </Link>
                </td>
                <td className="px-4 py-2 font-mono">{r.sku}</td>
                <td className={`px-4 py-2 ${r.onHand < 0 ? "font-semibold text-destructive" : ""}`}>
                  {r.onHand}
                </td>
                <td className="px-4 py-2">{formatPKR(r.valueAtCost)}</td>
                <td className="px-4 py-2">{formatPKR(r.valueAtPrice)}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">
                  No matching variants.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
