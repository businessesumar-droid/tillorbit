import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { getCurrentMember } from "@/lib/current-member";
import { StockAdjustForm } from "./stock-adjust-form";

export default async function StockAdjustPage() {
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const member = await getCurrentMember();
  const allowed =
    member?.role === "owner" || member?.role === "manager" || member?.role === "warehouse";
  if (!allowed) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10 text-center text-sm text-muted-foreground">
        You are not allowed to adjust stock.
      </main>
    );
  }

  const supabase = await createClient();
  const { data: variants } = await supabase
    .from("variants")
    .select(
      "id, sku, color, size, products(name), variant_barcodes(code), stock_levels(on_hand)",
    )
    .eq("store_id", storeId)
    .eq("status", "active")
    .order("sku");

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-10">
      <h1 className="text-xl font-semibold">Stock adjust</h1>
      <StockAdjustForm
        needsPin={member?.role === "warehouse"}
        variants={(variants ?? []).map((v) => ({
          id: v.id,
          sku: v.sku,
          color: v.color,
          size: v.size,
          productName: v.products?.name ?? "",
          barcodes: v.variant_barcodes.map((b) => b.code),
          onHand: v.stock_levels?.[0]?.on_hand ?? 0,
        }))}
      />
    </main>
  );
}
