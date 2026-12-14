import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { ReturnForm } from "./return-form";
import { FormButton } from "@/components/form-button";

export default async function ReturnsPage({
  searchParams,
}: {
  searchParams: Promise<{ receiptNo?: string }>;
}) {
  const { receiptNo } = await searchParams;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // The open-session check and the store's return-window setting are
  // independent of each other, so fetch them together.
  const [{ data: session }, { data: store }] = await Promise.all([
    supabase
      .from("register_sessions")
      .select("id")
      .eq("store_id", storeId)
      .eq("opened_by", user!.id)
      .eq("status", "open")
      .maybeSingle(),
    supabase.from("stores").select("return_window_days").eq("id", storeId).maybeSingle(),
  ]);

  if (!session) {
    return (
      <main className="mx-auto max-w-sm space-y-4 px-4 py-10 text-center">
        <p className="text-sm text-muted-foreground">
          You need to open the register before processing a return.
        </p>
        <Link
          href="/register"
          className="inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
        >
          Open register
        </Link>
      </main>
    );
  }

  let sale = null;
  let lines: Array<{
    id: string;
    variantId: string;
    label: string;
    unitPrice: number;
    qtySold: number;
    qtyAlreadyReturned: number;
  }> = [];

  if (receiptNo) {
    const { data: foundSale } = await supabase
      .from("sales")
      .select("id, receipt_no, total, paid_total, created_at")
      .eq("store_id", storeId)
      .eq("receipt_no", receiptNo.trim())
      .maybeSingle();

    if (foundSale) {
      sale = foundSale;
      const { data: saleLines } = await supabase
        .from("sale_lines")
        .select("id, variant_id, qty, unit_price, variants(sku, color, size, products(name))")
        .eq("sale_id", foundSale.id);

      const lineIds = (saleLines ?? []).map((l) => l.id);
      const { data: returnLines } = await supabase
        .from("return_lines")
        .select("sale_line_id, qty")
        .in("sale_line_id", lineIds.length > 0 ? lineIds : [""]);

      const returnedByLineId = new Map<string, number>();
      for (const rl of returnLines ?? []) {
        returnedByLineId.set(
          rl.sale_line_id,
          (returnedByLineId.get(rl.sale_line_id) ?? 0) + rl.qty,
        );
      }

      lines = (saleLines ?? []).map((l) => ({
        id: l.id,
        variantId: l.variant_id,
        label: `${l.variants?.products?.name} — ${l.variants?.color}/${l.variants?.size} (${l.variants?.sku})`,
        unitPrice: l.unit_price,
        qtySold: l.qty,
        qtyAlreadyReturned: returnedByLineId.get(l.id) ?? 0,
      }));
    }
  }

  // This is a Server Component rendered fresh per request, so reading
  // the current time here is intentional (not a client re-render issue).
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const outsideWindow = sale
    ? now - new Date(sale.created_at).getTime() >
      (store?.return_window_days ?? 7) * 24 * 60 * 60 * 1000
    : false;

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-xl font-semibold">Returns & exchanges</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Use this when a customer brings an item back. Type or scan the receipt number to give a
          refund, or exchange it for a different item.
        </p>
      </div>

      <form className="flex gap-3">
        <input
          name="receiptNo"
          defaultValue={receiptNo}
          placeholder="Receipt no. (e.g. BZR-000001)"
          className="w-full rounded-md border px-3 py-2 text-sm"
        />
        <FormButton
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
          >
          Find
        </FormButton>
      </form>

      {receiptNo && !sale && (
        <p className="text-sm text-muted-foreground">No sale found with that receipt number.</p>
      )}

      {sale && (
        <ReturnForm
          sessionId={session.id}
          saleId={sale.id}
          paidTotal={sale.paid_total}
          outsideWindow={outsideWindow}
          lines={lines}
        />
      )}
    </main>
  );
}
