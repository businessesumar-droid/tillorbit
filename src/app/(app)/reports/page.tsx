import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { getCurrentMember } from "@/lib/current-member";
import { formatPKR } from "@/lib/format-pkr";
import { karachiDateString, karachiDayRangeUtc } from "@/lib/karachi-time";
import { FormButton } from "@/components/form-button";
import { SalesTrendChart } from "./sales-trend-chart";
import { TopItemsChart } from "./top-items-chart";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const params = await searchParams;
  // storeId and member are independent lookups (member re-resolves the
  // store internally), so fetch them together.
  const [storeId, member] = await Promise.all([getCurrentStoreId(), getCurrentMember()]);
  if (!storeId) redirect("/select-store");

  if (!member || (member.role !== "owner" && member.role !== "manager")) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10 text-center text-sm text-muted-foreground">
        Only the owner or manager can view reports.
      </main>
    );
  }

  const today = karachiDateString();
  const from = params.from ?? today;
  const to = params.to ?? today;
  const { fromUtc, toExclusiveUtc } = karachiDayRangeUtc(from, to);

  const supabase = await createClient();

  // sales, returns, store, and variants all depend only on storeId
  // (and the date range for sales/returns), not on each other, so
  // fetch them together instead of one after another.
  const [{ data: sales }, { data: returns }, { data: store }, { data: variants }] =
    await Promise.all([
      supabase
        .from("sales")
        .select("id, subtotal, discount_total, total, cashier_id, created_at")
        .eq("store_id", storeId)
        .gte("created_at", fromUtc)
        .lt("created_at", toExclusiveUtc),
      supabase
        .from("returns")
        .select("refund_total")
        .eq("store_id", storeId)
        .gte("created_at", fromUtc)
        .lt("created_at", toExclusiveUtc),
      supabase.from("stores").select("low_stock_threshold").eq("id", storeId).maybeSingle(),
      supabase
        .from("variants")
        .select("sku, color, size, cost_price, sale_price, products(name), stock_levels(on_hand)")
        .eq("store_id", storeId)
        .eq("status", "active"),
    ]);

  const saleIds = (sales ?? []).map((s) => s.id);
  const userIds = [...new Set((sales ?? []).map((s) => s.cashier_id))];

  // payments, lines, and profileRows all depend on the sales list we
  // already have, not on each other, so fetch them together.
  const [{ data: payments }, { data: lines }, { data: profileRows }] = await Promise.all([
    supabase
      .from("sale_payments")
      .select("method, amount")
      .in("sale_id", saleIds.length > 0 ? saleIds : [""]),
    supabase
      .from("sale_lines")
      .select("qty, line_total, unit_cost_snapshot, variant_id, variants(sku, products(name))")
      .in("sale_id", saleIds.length > 0 ? saleIds : [""]),
    supabase
      .from("profiles")
      .select("user_id, full_name")
      .in("user_id", userIds.length > 0 ? userIds : [""]),
  ]);
  const nameByUserId = new Map((profileRows ?? []).map((p) => [p.user_id, p.full_name]));

  const salesCount = sales?.length ?? 0;
  const gross = (sales ?? []).reduce((sum, s) => sum + s.subtotal, 0);
  const discounts = (sales ?? []).reduce((sum, s) => sum + s.discount_total, 0);
  const net = (sales ?? []).reduce((sum, s) => sum + s.total, 0);
  const returnsTotal = (returns ?? []).reduce((sum, r) => sum + r.refund_total, 0);
  const netAfterReturns = net - returnsTotal;

  const byMethod = (payments ?? []).reduce<Record<string, number>>((acc, p) => {
    acc[p.method] = (acc[p.method] ?? 0) + p.amount;
    return acc;
  }, {});

  const byCashier = (sales ?? []).reduce<Record<string, number>>((acc, s) => {
    const name = nameByUserId.get(s.cashier_id) ?? "—";
    acc[name] = (acc[name] ?? 0) + s.total;
    return acc;
  }, {});

  const topItemsMap = new Map<string, { name: string; qty: number; revenue: number }>();
  let grossProfit = 0;
  for (const l of lines ?? []) {
    grossProfit += l.line_total - l.unit_cost_snapshot * l.qty;
    const key = l.variant_id;
    const existing = topItemsMap.get(key) ?? {
      name: `${l.variants?.products?.name} (${l.variants?.sku})`,
      qty: 0,
      revenue: 0,
    };
    existing.qty += l.qty;
    existing.revenue += l.line_total;
    topItemsMap.set(key, existing);
  }
  const topItems = [...topItemsMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10);

  // One point per calendar day in Karachi time, filling in zero for
  // days with no sales, so the trend line doesn't skip gaps.
  const dailyTotalsMap = new Map<string, number>();
  for (const s of sales ?? []) {
    const day = karachiDateString(new Date(s.created_at));
    dailyTotalsMap.set(day, (dailyTotalsMap.get(day) ?? 0) + s.total);
  }
  const dailyTotals: { date: string; total: number }[] = [];
  for (let d = new Date(`${from}T00:00:00+05:00`); d <= new Date(`${to}T00:00:00+05:00`); d.setDate(d.getDate() + 1)) {
    const day = karachiDateString(d);
    dailyTotals.push({ date: day, total: dailyTotalsMap.get(day) ?? 0 });
  }

  const threshold = store?.low_stock_threshold ?? 2;
  const lowStock = (variants ?? [])
    .map((v) => ({ ...v, onHand: v.stock_levels?.[0]?.on_hand ?? 0 }))
    .filter((v) => v.onHand <= threshold);

  const stockValueCost = (variants ?? []).reduce(
    (sum, v) => sum + (v.stock_levels?.[0]?.on_hand ?? 0) * v.cost_price,
    0,
  );
  const stockValuePrice = (variants ?? []).reduce(
    (sum, v) => sum + (v.stock_levels?.[0]?.on_hand ?? 0) * v.sale_price,
    0,
  );

  const csvHref = (type: string) =>
    `/api/reports/csv?type=${type}&from=${from}&to=${to}`;

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-10">
      <div>
        <h1 className="text-xl font-semibold">Reports</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          See how the shop is doing: total sales, profit, best-selling items, and low stock — for
          any date range you pick. Download any report as a CSV file to open in Excel.
        </p>
      </div>

      <form className="flex flex-wrap gap-3 text-sm">
        <input name="from" type="date" defaultValue={from} className="rounded-md border px-3 py-2" />
        <input name="to" type="date" defaultValue={to} className="rounded-md border px-3 py-2" />
        <FormButton className="rounded-md bg-primary px-4 py-2 font-medium text-white hover:bg-primary/90">
          Apply
        </FormButton>
      </form>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h2 className="font-medium">Sales trend</h2>
        <SalesTrendChart data={dailyTotals} />
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-medium">Shop sales</h2>
          <a href={csvHref("sales")} className="text-xs text-muted-foreground hover:underline">
            Export CSV
          </a>
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
          <div>Count: {salesCount}</div>
          <div>Gross: {formatPKR(gross)}</div>
          <div>Discounts: {formatPKR(discounts)}</div>
          <div>Net: {formatPKR(net)}</div>
          <div>Returns: {formatPKR(returnsTotal)}</div>
          <div>Net after returns: {formatPKR(netAfterReturns)}</div>
        </div>
        <div className="grid grid-cols-2 gap-4 pt-2 text-sm">
          <div>
            <p className="font-medium">By payment method</p>
            {Object.entries(byMethod).map(([m, amt]) => (
              <p key={m} className="capitalize">
                {m.replace("_", " ")}: {formatPKR(amt)}
              </p>
            ))}
          </div>
          <div>
            <p className="font-medium">By cashier</p>
            {Object.entries(byCashier).map(([name, amt]) => (
              <p key={name}>
                {name}: {formatPKR(amt)}
              </p>
            ))}
          </div>
        </div>
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-medium">Top items</h2>
          <a href={csvHref("top-items")} className="text-xs text-muted-foreground hover:underline">
            Export CSV
          </a>
        </div>
        <TopItemsChart data={topItems} />
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th>Item</th>
              <th>Qty</th>
              <th>Revenue</th>
            </tr>
          </thead>
          <tbody>
            {topItems.map((i) => (
              <tr key={i.name} className="border-t">
                <td>{i.name}</td>
                <td>{i.qty}</td>
                <td>{formatPKR(i.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-lg border bg-card p-4 text-sm">
        <h2 className="font-medium">Gross profit</h2>
        <p>{formatPKR(grossProfit)}</p>
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-medium">Low stock (≤ {threshold})</h2>
          <a href={csvHref("low-stock")} className="text-xs text-muted-foreground hover:underline">
            Export CSV
          </a>
        </div>
        <table className="w-full text-sm">
          <tbody>
            {lowStock.map((v, i) => (
              <tr key={i} className="border-t">
                <td>
                  {v.products?.name} — {v.color}/{v.size} ({v.sku})
                </td>
                <td>{v.onHand}</td>
              </tr>
            ))}
            {lowStock.length === 0 && (
              <tr>
                <td className="py-2 text-muted-foreground">No low stock items.</td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="rounded-lg border bg-card p-4 text-sm">
        <h2 className="font-medium">Stock value</h2>
        <p>At cost: {formatPKR(stockValueCost)}</p>
        <p>At price: {formatPKR(stockValuePrice)}</p>
      </section>
    </main>
  );
}
