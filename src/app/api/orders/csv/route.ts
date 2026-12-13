import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { toCsv } from "@/lib/csv";
import type { OnlineOrderStatus } from "@/lib/online-order-status";

export async function GET(request: NextRequest) {
  const storeId = await getCurrentStoreId();
  if (!storeId) {
    return NextResponse.json({ error: "No current store." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const stockProblem = searchParams.get("stockProblem") === "1";
  const highCod = searchParams.get("highCod") === "1";
  const blacklisted = searchParams.get("blacklisted") === "1";

  const supabase = await createClient();
  const { data: store } = await supabase
    .from("stores")
    .select("high_cod_amount")
    .eq("id", storeId)
    .single();

  let query = supabase
    .from("online_orders")
    .select(
      "order_number, created_at, customer_name, phone_raw, city, total, payment_type, fake_score, status, stock_problem, customers(blacklisted)",
    )
    .eq("store_id", storeId)
    .order("created_at", { ascending: false });

  if (status) query = query.eq("status", status as OnlineOrderStatus);
  if (stockProblem) query = query.eq("stock_problem", true);
  if (highCod) query = query.eq("payment_type", "cod").gte("total", store?.high_cod_amount ?? 25000);

  const { data: rows } = await query;
  const filtered = blacklisted ? (rows ?? []).filter((r) => r.customers?.blacklisted) : (rows ?? []);

  const csv = toCsv([
    ["Order", "Date", "Customer", "Phone", "City", "Total", "Payment", "Fake score", "Status"],
    ...filtered.map((o) => [
      o.order_number,
      o.created_at,
      o.customer_name,
      o.phone_raw,
      o.city,
      o.total,
      o.payment_type,
      o.fake_score,
      o.status,
    ]),
  ]);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="online_orders.csv"`,
    },
  });
}
