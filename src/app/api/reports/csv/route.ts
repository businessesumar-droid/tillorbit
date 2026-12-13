import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { karachiDateString, karachiDayRangeUtc } from "@/lib/karachi-time";

function toCsv(rows: (string | number)[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const s = String(cell);
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(","),
    )
    .join("\n");
}

export async function GET(request: NextRequest) {
  const storeId = await getCurrentStoreId();
  if (!storeId) {
    return NextResponse.json({ error: "No current store." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const today = karachiDateString();
  const from = searchParams.get("from") ?? today;
  const to = searchParams.get("to") ?? today;
  const { fromUtc, toExclusiveUtc } = karachiDayRangeUtc(from, to);

  const supabase = await createClient();
  let csv: string;
  let filename: string;

  if (type === "sales") {
    const { data: sales } = await supabase
      .from("sales")
      .select("receipt_no, subtotal, discount_total, total, paid_total, created_at")
      .eq("store_id", storeId)
      .gte("created_at", fromUtc)
      .lt("created_at", toExclusiveUtc)
      .order("created_at");

    csv = toCsv([
      ["Receipt", "Subtotal", "Discount", "Total", "Paid", "Date"],
      ...(sales ?? []).map((s) => [
        s.receipt_no,
        s.subtotal,
        s.discount_total,
        s.total,
        s.paid_total,
        s.created_at,
      ]),
    ]);
    filename = `sales_${from}_${to}.csv`;
  } else if (type === "top-items") {
    const { data: sales } = await supabase
      .from("sales")
      .select("id")
      .eq("store_id", storeId)
      .gte("created_at", fromUtc)
      .lt("created_at", toExclusiveUtc);
    const saleIds = (sales ?? []).map((s) => s.id);

    const { data: lines } = await supabase
      .from("sale_lines")
      .select("qty, line_total, variants(sku, products(name))")
      .in("sale_id", saleIds.length > 0 ? saleIds : [""]);

    const map = new Map<string, { qty: number; revenue: number }>();
    for (const l of lines ?? []) {
      const key = `${l.variants?.products?.name} (${l.variants?.sku})`;
      const existing = map.get(key) ?? { qty: 0, revenue: 0 };
      existing.qty += l.qty;
      existing.revenue += l.line_total;
      map.set(key, existing);
    }

    csv = toCsv([
      ["Item", "Qty", "Revenue"],
      ...[...map.entries()].map(([name, v]) => [name, v.qty, v.revenue]),
    ]);
    filename = `top_items_${from}_${to}.csv`;
  } else if (type === "low-stock") {
    const { data: store } = await supabase
      .from("stores")
      .select("low_stock_threshold")
      .eq("id", storeId)
      .maybeSingle();
    const threshold = store?.low_stock_threshold ?? 2;

    const { data: variants } = await supabase
      .from("variants")
      .select("sku, color, size, products(name), stock_levels(on_hand)")
      .eq("store_id", storeId)
      .eq("status", "active");

    const lowStock = (variants ?? [])
      .map((v) => ({ ...v, onHand: v.stock_levels?.[0]?.on_hand ?? 0 }))
      .filter((v) => v.onHand <= threshold);

    csv = toCsv([
      ["Product", "Color", "Size", "SKU", "On hand"],
      ...lowStock.map((v) => [v.products?.name ?? "", v.color, v.size, v.sku, v.onHand]),
    ]);
    filename = `low_stock.csv`;
  } else {
    return NextResponse.json({ error: "Unknown report type." }, { status: 400 });
  }

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
