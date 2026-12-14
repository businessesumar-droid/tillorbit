import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { formatPKR } from "@/lib/format-pkr";
import { toKarachiTime } from "@/lib/karachi-time";
import { STATUS_LABELS, type OnlineOrderStatus } from "@/lib/online-order-status";
import { setCustomerBlacklist } from "../../orders/actions";
import { FormButton } from "@/components/form-button";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();
  const { data: customer } = await supabase
    .from("customers")
    .select(
      "id, name, phone_raw, city, address, orders_count, delivered_count, returned_count, refused_count, blacklisted, blacklist_reason, notes",
    )
    .eq("store_id", storeId)
    .eq("id", id)
    .maybeSingle();
  if (!customer) notFound();

  const [{ data: onlineOrders }, { data: sales }] = await Promise.all([
    supabase
      .from("online_orders")
      .select("id, order_number, status, total, created_at")
      .eq("store_id", storeId)
      .eq("customer_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("sales")
      .select("id, receipt_no, total, created_at")
      .eq("store_id", storeId)
      .eq("customer_id", id)
      .order("created_at", { ascending: false }),
  ]);

  async function blacklistAction(formData: FormData) {
    "use server";
    const blacklisted = formData.get("blacklisted") === "1";
    const reason = String(formData.get("reason") ?? "");
    const result = await setCustomerBlacklist(customer!.id, blacklisted, reason);
    if ("error" in result) throw new Error(result.error);
  }

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{customer.name || customer.phone_raw}</h1>
        <Link href="/customers" className="text-sm text-muted-foreground hover:underline">
          ← Back to customers
        </Link>
      </div>

      <section className="rounded-lg border bg-card p-4">
        <p className="text-sm">
          <a href={`tel:${customer.phone_raw}`} className="underline">
            {customer.phone_raw}
          </a>
        </p>
        <p className="text-sm text-muted-foreground">
          {customer.address}
          {customer.address && customer.city && ", "}
          {customer.city}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {customer.orders_count} orders · {customer.delivered_count} delivered ·{" "}
          {customer.returned_count} returned · {customer.refused_count} refused
        </p>
        {customer.blacklisted && (
          <p className="mt-1 text-sm text-destructive">Blacklisted: {customer.blacklist_reason}</p>
        )}
        <form action={blacklistAction} className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <input type="hidden" name="blacklisted" value={customer.blacklisted ? "0" : "1"} />
          {!customer.blacklisted && (
            <input name="reason" placeholder="Reason" className="min-w-0 flex-1 rounded-md border px-2 py-1" />
          )}
          <FormButton className="rounded-md border px-3 py-1.5 font-medium hover:bg-accent">
            {customer.blacklisted ? "Remove from blacklist" : "Blacklist this customer"}
          </FormButton>
        </form>
      </section>

      <section className="rounded-lg border bg-card p-4">
        <h2 className="font-medium">Online orders</h2>
        <ul className="mt-2 divide-y text-sm">
          {(onlineOrders ?? []).map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-x-3 py-2">
              <Link href={`/orders/${o.id}`} className="font-mono hover:underline">
                {o.order_number}
              </Link>
              <span>{STATUS_LABELS[o.status as OnlineOrderStatus]}</span>
              <span>{formatPKR(o.total)}</span>
              <span className="text-muted-foreground">{toKarachiTime(o.created_at)}</span>
            </li>
          ))}
          {(onlineOrders ?? []).length === 0 && <li className="py-2 text-muted-foreground">None yet.</li>}
        </ul>
      </section>

      <section className="rounded-lg border bg-card p-4">
        <h2 className="font-medium">Shop sales</h2>
        <ul className="mt-2 divide-y text-sm">
          {(sales ?? []).map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-3 py-2">
              <Link href={`/sales/${s.id}`} className="font-mono hover:underline">
                {s.receipt_no}
              </Link>
              <span>{formatPKR(s.total)}</span>
              <span className="text-muted-foreground">{toKarachiTime(s.created_at)}</span>
            </li>
          ))}
          {(sales ?? []).length === 0 && <li className="py-2 text-muted-foreground">None yet.</li>}
        </ul>
      </section>
    </main>
  );
}
