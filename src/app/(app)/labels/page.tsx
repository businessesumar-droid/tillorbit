import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { LabelPrintView } from "./label-print-view";

export default async function LabelsPage({
  searchParams,
}: {
  searchParams: Promise<{ variantIds?: string; qtys?: string }>;
}) {
  const params = await searchParams;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const variantIds = (params.variantIds ?? "").split(",").filter(Boolean);
  const qtys = (params.qtys ?? "").split(",").filter(Boolean).map(Number);
  const initialQty = Object.fromEntries(
    variantIds.map((id, i) => [id, qtys[i] ?? 1]),
  );

  const supabase = await createClient();
  const { data: store } = await supabase
    .from("stores")
    .select("name, short_code, label_width_mm, label_height_mm")
    .eq("id", storeId)
    .maybeSingle();

  const { data: variants } =
    variantIds.length > 0
      ? await supabase
          .from("variants")
          .select("id, sku, color, size, sale_price, products(name)")
          .in("id", variantIds)
      : { data: [] };

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-10">
      <h1 className="text-xl font-semibold">Print labels</h1>
      <LabelPrintView
        storeName={store?.short_code ?? "STORE"}
        labelWidthMm={store?.label_width_mm ?? 50}
        labelHeightMm={store?.label_height_mm ?? 25}
        initialQty={initialQty}
        variants={(variants ?? []).map((v) => ({
          id: v.id,
          sku: v.sku,
          color: v.color,
          size: v.size,
          price: v.sale_price,
          productName: v.products?.name ?? "",
        }))}
      />
    </main>
  );
}
