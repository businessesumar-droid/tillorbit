import Link from "next/link";
import { redirect } from "next/navigation";
import { Receipt } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { formatPKR } from "@/lib/format-pkr";
import { karachiDayRangeUtc, toKarachiTime } from "@/lib/karachi-time";
import { EmptyState } from "@/components/empty-state";
import { FormButton } from "@/components/form-button";

export default async function SalesHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; cashier?: string; method?: string }>;
}) {
  const params = await searchParams;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();

  let query = supabase
    .from("sales")
    .select("id, receipt_no, total, cashier_id, created_at")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (params.from) {
    query = query.gte("created_at", karachiDayRangeUtc(params.from, params.from).fromUtc);
  }
  if (params.to) {
    query = query.lt("created_at", karachiDayRangeUtc(params.to, params.to).toExclusiveUtc);
  }
  if (params.cashier) query = query.eq("cashier_id", params.cashier);

  const { data: sales } = await query;
  const saleIds = (sales ?? []).map((s) => s.id);
  const userIds = [...new Set((sales ?? []).map((s) => s.cashier_id))];

  // These three only depend on the sale list we already have, not on
  // each other, so fetch them together instead of one-by-one.
  const [{ data: payments }, { data: saleLines }, { data: profileRows }] = await Promise.all([
    supabase
      .from("sale_payments")
      .select("sale_id, method")
      .in("sale_id", saleIds.length > 0 ? saleIds : [""]),
    supabase
      .from("sale_lines")
      .select("id, sale_id, qty")
      .in("sale_id", saleIds.length > 0 ? saleIds : [""]),
    supabase
      .from("profiles")
      .select("user_id, full_name")
      .in("user_id", userIds.length > 0 ? userIds : [""]),
  ]);

  const methodsBySale = new Map<string, Set<string>>();
  for (const p of payments ?? []) {
    if (!methodsBySale.has(p.sale_id)) methodsBySale.set(p.sale_id, new Set());
    methodsBySale.get(p.sale_id)!.add(p.method);
  }

  const { data: returnLines } = await supabase
    .from("return_lines")
    .select("sale_line_id, qty")
    .in(
      "sale_line_id",
      (saleLines ?? []).map((l) => l.id).length > 0
        ? (saleLines ?? []).map((l) => l.id)
        : [""],
    );

  const returnedQtyByLine = new Map<string, number>();
  for (const rl of returnLines ?? []) {
    returnedQtyByLine.set(
      rl.sale_line_id,
      (returnedQtyByLine.get(rl.sale_line_id) ?? 0) + rl.qty,
    );
  }

  const saleLinesBySale = new Map<string, { sold: number; returned: number }>();
  for (const l of saleLines ?? []) {
    const existing = saleLinesBySale.get(l.sale_id) ?? { sold: 0, returned: 0 };
    existing.sold += l.qty;
    existing.returned += returnedQtyByLine.get(l.id) ?? 0;
    saleLinesBySale.set(l.sale_id, existing);
  }

  const nameByUserId = new Map((profileRows ?? []).map((p) => [p.user_id, p.full_name]));

  let filtered = sales ?? [];
  if (params.method) {
    filtered = filtered.filter((s) => methodsBySale.get(s.id)?.has(params.method!));
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-xl font-semibold">Sales history</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Every sale made in this shop. Use it to look up an old sale, check what a cashier sold, or
          reprint a receipt.
        </p>
      </div>

      <form className="flex flex-wrap gap-3 text-sm">
        <input name="from" type="date" defaultValue={params.from} className="rounded-md border px-3 py-2" />
        <input name="to" type="date" defaultValue={params.to} className="rounded-md border px-3 py-2" />
        <select name="method" defaultValue={params.method ?? ""} className="rounded-md border px-3 py-2">
          <option value="">All payment methods</option>
          <option value="cash">Cash</option>
          <option value="card">Card</option>
          <option value="bank_transfer">Bank transfer</option>
          <option value="jazzcash">JazzCash</option>
          <option value="easypaisa">Easypaisa</option>
          <option value="other">Other</option>
        </select>
        <FormButton className="rounded-md bg-primary px-4 py-2 font-medium text-white hover:bg-primary/90">
          Filter
        </FormButton>
      </form>

      <div className="overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-muted-foreground">
            <tr>
              <th className="px-4 py-2">Receipt</th>
              <th className="px-4 py-2">Time</th>
              <th className="px-4 py-2">Cashier</th>
              <th className="px-4 py-2">Total</th>
              <th className="px-4 py-2">Payment</th>
              <th className="px-4 py-2">Returned</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((s) => {
              const lineStats = saleLinesBySale.get(s.id);
              const returned =
                !lineStats || lineStats.returned === 0
                  ? "No"
                  : lineStats.returned >= lineStats.sold
                    ? "Yes"
                    : "Partly";
              return (
                <tr key={s.id} className="border-t">
                  <td className="px-4 py-2">
                    <Link href={`/sales/${s.id}`} className="font-mono hover:underline">
                      {s.receipt_no}
                    </Link>
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap">{toKarachiTime(s.created_at)}</td>
                  <td className="px-4 py-2">{nameByUserId.get(s.cashier_id) ?? "—"}</td>
                  <td className="px-4 py-2">{formatPKR(s.total)}</td>
                  <td className="px-4 py-2 capitalize">
                    {[...(methodsBySale.get(s.id) ?? [])].map((m) => m.replace("_", " ")).join(", ")}
                  </td>
                  <td className="px-4 py-2">{returned}</td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6}>
                  <EmptyState icon={Receipt} label="No sales found." />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
