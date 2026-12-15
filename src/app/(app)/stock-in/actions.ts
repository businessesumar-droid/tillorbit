"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";

type LineInput = { variant_id: string; qty: number; cost_price: number };

export async function submitStockIn(formData: FormData) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  const supplierName = String(formData.get("supplierName") ?? "").trim() || null;
  const note = String(formData.get("note") ?? "").trim() || null;
  const linesJson = String(formData.get("lines") ?? "[]");

  let lines: LineInput[];
  try {
    lines = JSON.parse(linesJson);
  } catch {
    return { error: "Invalid line data." };
  }
  if (!Array.isArray(lines) || lines.length === 0) {
    return { error: "Add at least one line." };
  }
  if (lines.some((l) => !l.variant_id || l.qty <= 0 || l.cost_price < 0)) {
    return { error: "Each line needs a variant, qty > 0, and cost >= 0." };
  }

  const supabase = await createClient();
  const { data: location } = await supabase
    .from("locations")
    .select("id")
    .eq("store_id", storeId)
    .eq("is_default", true)
    .maybeSingle();
  if (!location) return { error: "No default location found for this store." };

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: batch, error } = await supabase.rpc("create_stock_in_batch", {
    p_store_id: storeId,
    p_location_id: location.id,
    p_supplier_name: supplierName as string,
    p_note: note as string,
    p_lines: lines,
    p_created_by: user!.id,
  });

  if (error) {
    return { error: `Could not save stock in: ${error.message}` };
  }

  // A "sells by the meter" bolt gets exactly one barcode no matter how
  // many meters it holds — its qty here is a decimeter count, not a
  // number of physical items, so it must never drive the label count.
  const { data: variantUnits } = await supabase
    .from("variants")
    .select("id, products(unit_of_measure)")
    .in(
      "id",
      lines.map((l) => l.variant_id),
    );
  const unitByVariantId = new Map(
    (variantUnits ?? []).map((v) => [v.id, v.products?.unit_of_measure ?? "piece"]),
  );

  const variantIds = lines.map((l) => l.variant_id).join(",");
  const qtys = lines
    .map((l) => (unitByVariantId.get(l.variant_id) === "meter" ? 1 : l.qty))
    .join(",");
  redirect(`/labels?variantIds=${variantIds}&qtys=${qtys}&batch=${batch.batch_no}`);
}
