import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/current-member";
import { getCurrentStoreId } from "@/lib/current-store";
import { formatPKR } from "@/lib/format-pkr";
import { karachiDayRangeUtc, karachiDateString } from "@/lib/karachi-time";

export default async function Home() {
  const member = await getCurrentMember();
  const storeId = await getCurrentStoreId();

  let todaysSalesLabel = "—";
  let cashInDrawer = "—";
  let lowStockCount = "—";
  let syncProblemsCount = "—";

  if (storeId) {
    const supabase = await createClient();
    const today = karachiDateString();
    const { fromUtc, toExclusiveUtc } = karachiDayRangeUtc(today, today);

    const { data: todaysSales } = await supabase
      .from("sales")
      .select("total")
      .eq("store_id", storeId)
      .gte("created_at", fromUtc)
      .lt("created_at", toExclusiveUtc);
    const salesTotal = (todaysSales ?? []).reduce((sum, s) => sum + s.total, 0);
    todaysSalesLabel = `${formatPKR(salesTotal)} (${todaysSales?.length ?? 0})`;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { data: session } = await supabase
      .from("register_sessions")
      .select("id, opening_cash")
      .eq("store_id", storeId)
      .eq("opened_by", user!.id)
      .eq("status", "open")
      .maybeSingle();

    if (session) {
      const { data: cashSalesRows } = await supabase
        .from("sale_payments")
        .select("amount, sales!inner(session_id)")
        .eq("method", "cash")
        .eq("sales.session_id", session.id);
      const cashSales = (cashSalesRows ?? []).reduce((sum, r) => sum + r.amount, 0);

      const { data: movements } = await supabase
        .from("cash_movements")
        .select("type, amount")
        .eq("session_id", session.id);
      const cashIn = (movements ?? [])
        .filter((m) => m.type === "in")
        .reduce((sum, m) => sum + m.amount, 0);
      const cashOut = (movements ?? [])
        .filter((m) => m.type === "out")
        .reduce((sum, m) => sum + m.amount, 0);

      cashInDrawer = formatPKR(session.opening_cash + cashSales + cashIn - cashOut);
    } else {
      cashInDrawer = "No open session";
    }

    const { data: store } = await supabase
      .from("stores")
      .select("low_stock_threshold")
      .eq("id", storeId)
      .maybeSingle();
    const threshold = store?.low_stock_threshold ?? 2;

    const { data: variants } = await supabase
      .from("variants")
      .select("id, stock_levels(on_hand)")
      .eq("store_id", storeId)
      .eq("status", "active");
    lowStockCount = String(
      (variants ?? []).filter((v) => (v.stock_levels?.[0]?.on_hand ?? 0) <= threshold).length,
    );

    const { count } = await supabase
      .from("sync_problems")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId)
      .is("resolved_at", null);
    syncProblemsCount = String(count ?? 0);
  }

  const cards = [
    { label: "Today's shop sales", value: todaysSalesLabel },
    { label: "Today's online orders", value: "—", note: "Coming in Level 7" },
    { label: "Cash in drawer", value: cashInDrawer },
    { label: "Low stock count", value: lowStockCount },
    { label: "Sync problems", value: syncProblemsCount },
    { label: "Orders with stock problem", value: "—", note: "Coming in Level 7" },
  ];

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-10">
      <div>
        <h1 className="text-2xl font-semibold">{member?.storeName ?? "Home"}</h1>
        <p className="text-sm text-gray-500">Today&apos;s overview.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <div key={card.label} className="rounded-lg border bg-white p-4">
            <p className="text-xs text-gray-500">{card.label}</p>
            <p className="mt-1 text-2xl font-semibold">{card.value}</p>
            {card.note && <p className="mt-1 text-xs text-gray-400">{card.note}</p>}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/pos"
          className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
        >
          New sale
        </Link>
        <Link
          href="/stock-in"
          className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-gray-100"
        >
          Stock in
        </Link>
        <button
          type="button"
          disabled
          title="Coming in Level 7"
          className="rounded-md border px-4 py-2 text-sm font-medium text-gray-400"
        >
          Online orders
        </button>
      </div>
    </main>
  );
}
