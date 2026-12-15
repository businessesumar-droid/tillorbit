import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { formatPKR } from "@/lib/format-pkr";
import { toKarachiTime } from "@/lib/karachi-time";
import { ReceiptPrintButton } from "./receipt-print-button";

export default async function ReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ saleId: string }>;
  searchParams: Promise<{ reprint?: string }>;
}) {
  const { saleId } = await params;
  const { reprint } = await searchParams;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();

  // The store lookup and the sale lookup are independent (store only
  // needs storeId, sale only needs saleId), so fetch them together.
  const [{ data: store }, { data: sale }] = await Promise.all([
    supabase
      .from("stores")
      .select("name, address, phone, ntn, receipt_footer")
      .eq("id", storeId)
      .maybeSingle(),
    supabase
      .from("sales")
      .select(
        "id, receipt_no, subtotal, discount_total, total, cashier_id, counter_staff_name, created_at",
      )
      .eq("id", saleId)
      .maybeSingle(),
  ]);
  if (!sale) notFound();

  // These three don't depend on each other — lines/payments only need
  // saleId, cashierProfile only needs sale.cashier_id, both already
  // known — so fetch them together.
  const [{ data: lines }, { data: payments }, { data: cashierProfile }] = await Promise.all([
    supabase
      .from("sale_lines")
      .select(
        "qty, unit_price, line_discount, line_total, variants(sku, color, size, products(name, unit_of_measure))",
      )
      .eq("sale_id", saleId),
    supabase.from("sale_payments").select("method, amount, reference").eq("sale_id", saleId),
    supabase.from("profiles").select("full_name").eq("user_id", sale.cashier_id).maybeSingle(),
  ]);

  const cashAmount = (payments ?? [])
    .filter((p) => p.method === "cash")
    .reduce((sum, p) => sum + p.amount, 0);
  const paidTotal = (payments ?? []).reduce((sum, p) => sum + p.amount, 0);
  const changeDue = Math.max(paidTotal - sale.total, 0);

  return (
    <div className="mx-auto max-w-xs space-y-3 px-4 py-6 font-mono text-xs">
      <style>{`
        @media print {
          @page { size: 80mm auto; margin: 0; }
          .no-print { display: none !important; }
        }
      `}</style>

      {reprint === "1" && (
        <p className="text-center font-bold text-destructive">REPRINT</p>
      )}

      <div className="text-center">
        <p className="font-bold">{store?.name}</p>
        {store?.address && <p>{store.address}</p>}
        {store?.phone && <p>{store.phone}</p>}
        {store?.ntn && <p>NTN: {store.ntn}</p>}
      </div>

      <hr />
      <p>Receipt: {sale.receipt_no}</p>
      <p>{toKarachiTime(sale.created_at)}</p>
      <p>Cashier: {cashierProfile?.full_name ?? "—"}</p>
      {sale.counter_staff_name && <p>Served by: {sale.counter_staff_name}</p>}
      <hr />

      {(lines ?? []).map((l, i) => {
        const isMeter = l.variants?.products?.unit_of_measure === "meter";
        return (
        <div key={i} className="flex justify-between">
          <span>
            {l.variants?.products?.name} {l.variants?.color}/{l.variants?.size}
            <br />
            {isMeter ? `${(l.qty / 10).toFixed(1)}m` : l.qty} x{" "}
            {formatPKR(isMeter ? l.unit_price * 10 : l.unit_price)}
            {isMeter ? "/m" : ""}
            {l.line_discount > 0 && ` (-${formatPKR(l.line_discount)})`}
          </span>
          <span>{formatPKR(l.line_total)}</span>
        </div>
        );
      })}

      <hr />
      <div className="flex justify-between">
        <span>Subtotal</span>
        <span>{formatPKR(sale.subtotal)}</span>
      </div>
      <div className="flex justify-between">
        <span>Discount</span>
        <span>-{formatPKR(sale.discount_total)}</span>
      </div>
      <div className="flex justify-between font-bold">
        <span>Total</span>
        <span>{formatPKR(sale.total)}</span>
      </div>
      <hr />

      {(payments ?? []).map((p, i) => (
        <div key={i} className="flex justify-between">
          <span className="capitalize">{p.method.replace("_", " ")}</span>
          <span>{formatPKR(p.amount)}</span>
        </div>
      ))}
      {cashAmount > 0 && (
        <div className="flex justify-between">
          <span>Change</span>
          <span>{formatPKR(changeDue)}</span>
        </div>
      )}

      <hr />
      {store?.receipt_footer && <p className="text-center">{store.receipt_footer}</p>}
      <p className="text-center font-bold">Thank you</p>

      <div className="no-print pt-4">
        <ReceiptPrintButton />
      </div>
    </div>
  );
}
