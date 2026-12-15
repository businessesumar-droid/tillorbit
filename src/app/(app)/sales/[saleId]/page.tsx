import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { formatPKR } from "@/lib/format-pkr";
import { toKarachiTime } from "@/lib/karachi-time";

export default async function SaleDetailPage({
  params,
}: {
  params: Promise<{ saleId: string }>;
}) {
  const { saleId } = await params;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();
  const { data: sale } = await supabase
    .from("sales")
    .select(
      "id, receipt_no, subtotal, discount_total, total, paid_total, cashier_id, counter_staff_name, created_at",
    )
    .eq("id", saleId)
    .maybeSingle();
  if (!sale) notFound();

  // These three don't depend on each other — lines/payments only need
  // saleId, cashierProfile only needs sale.cashier_id, both already
  // known — so fetch them together.
  const [{ data: lines }, { data: payments }, { data: cashierProfile }] = await Promise.all([
    supabase
      .from("sale_lines")
      .select(
        "id, qty, unit_price, line_discount, line_total, variants(sku, color, size, products(name, unit_of_measure))",
      )
      .eq("sale_id", saleId),
    supabase.from("sale_payments").select("method, amount, reference").eq("sale_id", saleId),
    supabase.from("profiles").select("full_name").eq("user_id", sale.cashier_id).maybeSingle(),
  ]);

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-10">
      <div>
        <Link href="/sales" className="text-sm text-muted-foreground hover:underline">
          ← Sales history
        </Link>
        <h1 className="mt-1 text-xl font-semibold">{sale.receipt_no}</h1>
        <p className="text-sm text-muted-foreground">
          {toKarachiTime(sale.created_at)} · Cashier: {cashierProfile?.full_name ?? "—"}
          {sale.counter_staff_name && <> · Served by: {sale.counter_staff_name}</>}
        </p>
      </div>

      <div className="flex gap-3">
        <a
          href={`/pos/receipt/${sale.id}?reprint=1`}
          target="_blank"
          className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent"
        >
          Reprint receipt
        </a>
        <Link
          href={`/returns?receiptNo=${encodeURIComponent(sale.receipt_no)}`}
          className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent"
        >
          Return
        </Link>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-muted-foreground">
            <tr>
              <th className="px-4 py-2">Item</th>
              <th className="px-4 py-2">Qty</th>
              <th className="px-4 py-2">Price</th>
              <th className="px-4 py-2">Discount</th>
              <th className="px-4 py-2">Total</th>
            </tr>
          </thead>
          <tbody>
            {(lines ?? []).map((l) => {
              const isMeter = l.variants?.products?.unit_of_measure === "meter";
              return (
                <tr key={l.id} className="border-t">
                  <td className="px-4 py-2">
                    {l.variants?.products?.name} — {l.variants?.color}/{l.variants?.size}
                  </td>
                  <td className="px-4 py-2">{isMeter ? `${(l.qty / 10).toFixed(1)}m` : l.qty}</td>
                  <td className="px-4 py-2">
                    {formatPKR(isMeter ? l.unit_price * 10 : l.unit_price)}
                    {isMeter ? "/m" : ""}
                  </td>
                  <td className="px-4 py-2">{formatPKR(l.line_discount)}</td>
                  <td className="px-4 py-2">{formatPKR(l.line_total)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="space-y-1 rounded-lg border bg-card p-4 text-sm">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatPKR(sale.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span>Discount</span>
          <span>-{formatPKR(sale.discount_total)}</span>
        </div>
        <div className="flex justify-between font-semibold">
          <span>Total</span>
          <span>{formatPKR(sale.total)}</span>
        </div>
        <hr />
        {(payments ?? []).map((p, i) => (
          <div key={i} className="flex justify-between capitalize">
            <span>
              {p.method.replace("_", " ")}
              {p.reference ? ` (${p.reference})` : ""}
            </span>
            <span>{formatPKR(p.amount)}</span>
          </div>
        ))}
      </div>
    </main>
  );
}
