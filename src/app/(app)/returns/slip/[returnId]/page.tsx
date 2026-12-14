import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { formatPKR } from "@/lib/format-pkr";
import { toKarachiTime } from "@/lib/karachi-time";
import { ReceiptPrintButton } from "../../../pos/receipt/[saleId]/receipt-print-button";

export default async function ReturnSlipPage({
  params,
}: {
  params: Promise<{ returnId: string }>;
}) {
  const { returnId } = await params;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();

  // The store lookup and the return lookup are independent (store only
  // needs storeId, ret only needs returnId), so fetch them together.
  const [{ data: store }, { data: ret }] = await Promise.all([
    supabase.from("stores").select("name, address, phone").eq("id", storeId).maybeSingle(),
    supabase
      .from("returns")
      .select("id, return_no, reason, refund_total, created_at, original_sale_id")
      .eq("id", returnId)
      .maybeSingle(),
  ]);
  if (!ret) notFound();

  // The original sale (depends on ret above) and the return's lines
  // (only need returnId) are independent of each other.
  const [{ data: originalSale }, { data: lines }] = await Promise.all([
    supabase.from("sales").select("receipt_no").eq("id", ret.original_sale_id).maybeSingle(),
    supabase
      .from("return_lines")
      .select("qty, condition, refund_amount, variants(sku, color, size, products(name))")
      .eq("return_id", returnId),
  ]);

  return (
    <div className="mx-auto max-w-xs space-y-3 px-4 py-6 font-mono text-xs">
      <style>{`
        @media print {
          @page { size: 80mm auto; margin: 0; }
          .no-print { display: none !important; }
        }
      `}</style>

      <div className="text-center">
        <p className="font-bold">{store?.name}</p>
        {store?.address && <p>{store.address}</p>}
        {store?.phone && <p>{store.phone}</p>}
      </div>

      <hr />
      <p>Return slip: {ret.return_no}</p>
      <p>Original receipt: {originalSale?.receipt_no}</p>
      <p>{toKarachiTime(ret.created_at)}</p>
      <p>Reason: {ret.reason}</p>
      <hr />

      {(lines ?? []).map((l, i) => (
        <div key={i} className="flex justify-between">
          <span>
            {l.variants?.products?.name} {l.variants?.color}/{l.variants?.size} x {l.qty} (
            {l.condition})
          </span>
          <span>{formatPKR(l.refund_amount)}</span>
        </div>
      ))}

      <hr />
      <div className="flex justify-between font-bold">
        <span>Refund total</span>
        <span>{formatPKR(ret.refund_total)}</span>
      </div>

      <div className="no-print pt-4">
        <ReceiptPrintButton />
      </div>
    </div>
  );
}
