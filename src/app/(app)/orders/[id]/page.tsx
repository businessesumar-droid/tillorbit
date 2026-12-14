import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { formatPKR } from "@/lib/format-pkr";
import { toKarachiTime } from "@/lib/karachi-time";
import { ALLOWED_TRANSITIONS, STATUS_LABELS, type OnlineOrderStatus } from "@/lib/online-order-status";
import {
  bookPostExShipment,
  changeOrderStatus,
  overrideOrderStatus,
  setCustomerBlacklist,
  updateOrderCourierInfo,
  updateOrderNotes,
} from "../actions";
import { FormButton } from "@/components/form-button";

function waLink(phoneNormalized: string | null): string | null {
  if (!phoneNormalized) return null;
  return `https://wa.me/92${phoneNormalized.slice(1)}`;
}

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();
  const { data: order } = await supabase
    .from("online_orders")
    .select(
      "id, order_number, status, created_at, status_changed_at, customer_id, customer_name, phone_raw, phone_normalized, address, city, payment_type, subtotal, shipping, discount, total, fake_score, fake_reasons, duplicate_of, stock_problem, courier, tracking_no, notes",
    )
    .eq("store_id", storeId)
    .eq("id", id)
    .maybeSingle();
  if (!order) notFound();

  const [{ data: customer }, { data: lines }, { data: history }, { data: duplicateOrder }, { data: location }] =
    await Promise.all([
      order.customer_id
        ? supabase
            .from("customers")
            .select("name, orders_count, delivered_count, returned_count, refused_count, blacklisted, blacklist_reason")
            .eq("id", order.customer_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from("online_order_lines")
        .select("id, sku, title, qty, unit_price, variant_id")
        .eq("order_id", order.id),
      supabase
        .from("order_status_history")
        .select("from_status, to_status, note, created_at, changed_by")
        .eq("order_id", order.id)
        .order("created_at", { ascending: false }),
      order.duplicate_of
        ? supabase.from("online_orders").select("id, order_number").eq("id", order.duplicate_of).maybeSingle()
        : Promise.resolve({ data: null }),
      supabase.from("locations").select("id").eq("store_id", storeId).eq("is_default", true).maybeSingle(),
    ]);

  const variantIds = (lines ?? []).map((l) => l.variant_id).filter((v): v is string => v !== null);
  const changedByIds = [...new Set((history ?? []).map((h) => h.changed_by).filter((v): v is string => v !== null))];

  // Stock levels (depends on lines/location above) and profiles
  // (depends on history above) don't depend on each other, so fetch
  // them together.
  const [{ data: stockLevels }, { data: profiles }] = await Promise.all([
    supabase
      .from("stock_levels")
      .select("variant_id, on_hand")
      .in("variant_id", variantIds.length > 0 ? variantIds : [""])
      .eq("location_id", location?.id ?? ""),
    supabase
      .from("profiles")
      .select("user_id, full_name")
      .in("user_id", changedByIds.length > 0 ? changedByIds : [""]),
  ]);
  const onHandByVariant = new Map((stockLevels ?? []).map((s) => [s.variant_id, s.on_hand]));
  const nameByUserId = new Map((profiles ?? []).map((p) => [p.user_id, p.full_name]));

  const status = order.status as OnlineOrderStatus;
  const nextSteps = ALLOWED_TRANSITIONS[status];
  const wa = waLink(order.phone_normalized);

  async function changeStatusAction(formData: FormData) {
    "use server";
    const toStatus = String(formData.get("toStatus")) as OnlineOrderStatus;
    const result = await changeOrderStatus(order!.id, toStatus);
    if ("error" in result) throw new Error(result.error);
  }

  async function returnReceivedAction(formData: FormData) {
    "use server";
    const received = formData.get("received") === "yes";
    const condition = String(formData.get("condition")) as "resellable" | "damaged";
    const result = await changeOrderStatus(order!.id, "return_received", { received, condition });
    if ("error" in result) throw new Error(result.error);
  }

  async function overrideAction(formData: FormData) {
    "use server";
    const toStatus = String(formData.get("toStatus")) as OnlineOrderStatus;
    const note = String(formData.get("note") ?? "");
    const result = await overrideOrderStatus(order!.id, toStatus, note);
    if ("error" in result) throw new Error(result.error);
  }

  async function courierAction(formData: FormData) {
    "use server";
    const result = await updateOrderCourierInfo(
      order!.id,
      String(formData.get("courier") ?? ""),
      String(formData.get("trackingNo") ?? ""),
    );
    if ("error" in result) throw new Error(result.error);
  }

  async function bookPostExAction() {
    "use server";
    const result = await bookPostExShipment(order!.id);
    if ("error" in result) throw new Error(result.error);
  }

  async function notesAction(formData: FormData) {
    "use server";
    const result = await updateOrderNotes(order!.id, String(formData.get("notes") ?? ""));
    if ("error" in result) throw new Error(result.error);
  }

  async function blacklistAction(formData: FormData) {
    "use server";
    const blacklisted = formData.get("blacklisted") === "1";
    const reason = String(formData.get("reason") ?? "");
    const result = await setCustomerBlacklist(order!.customer_id!, blacklisted, reason);
    if ("error" in result) throw new Error(result.error);
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Order {order.order_number}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Only the status buttons that make sense next are shown — this stops an order being
            moved to the wrong status by mistake.
          </p>
        </div>
        <Link href="/orders" className="shrink-0 text-sm text-muted-foreground hover:underline">
          ← Back to orders
        </Link>
      </div>

      <section className="rounded-lg border bg-card p-4">
        <div className="flex items-center justify-between">
          <span className="font-medium">{STATUS_LABELS[status]}</span>
          <span className="text-xs text-muted-foreground">{toKarachiTime(order.status_changed_at)}</span>
        </div>
        {order.stock_problem && (
          <p className="mt-1 text-sm text-destructive">Stock problem — on hand went negative for a line.</p>
        )}
        {duplicateOrder && (
          <p className="mt-1 text-sm">
            Possible duplicate of{" "}
            <Link href={`/orders/${duplicateOrder.id}`} className="font-mono underline">
              {duplicateOrder.order_number}
            </Link>
          </p>
        )}
        {order.fake_score > 0 && (
          <div className="mt-2 text-sm">
            <span
              className={`rounded px-1.5 py-0.5 text-xs ${order.fake_score >= 60 ? "bg-destructive/10 text-destructive" : "bg-yellow-100 text-yellow-700"}`}
            >
              Fake score: {order.fake_score}
            </span>
            <ul className="mt-1 list-inside list-disc text-muted-foreground">
              {(order.fake_reasons as string[]).map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}

        {status === "returned" ? (
          <form action={returnReceivedAction} className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span>Return received?</span>
            <select name="received" className="rounded-md border px-2 py-1">
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
            <select name="condition" className="rounded-md border px-2 py-1">
              <option value="resellable">Resellable</option>
              <option value="damaged">Damaged</option>
            </select>
            <FormButton className="rounded-md bg-primary px-3 py-1.5 font-medium text-white hover:bg-primary/90">
              Save
            </FormButton>
          </form>
        ) : (
          nextSteps.length > 0 && (
            <form action={changeStatusAction} className="mt-4 flex flex-wrap gap-2">
              {nextSteps.map((s) => (
                <FormButton
                  key={s}
                  name="toStatus"
                  value={s}
                  className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary/90"
                >
                  {STATUS_LABELS[s]}
                </FormButton>
              ))}
            </form>
          )
        )}

        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-muted-foreground">Owner override (any status, needs a note)</summary>
          <form action={overrideAction} className="mt-2 flex flex-wrap items-center gap-2">
            <select name="toStatus" className="rounded-md border px-2 py-1">
              {Object.keys(STATUS_LABELS).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s as OnlineOrderStatus]}
                </option>
              ))}
            </select>
            <input
              name="note"
              placeholder="Why override?"
              required
              className="min-w-0 flex-1 rounded-md border px-2 py-1"
            />
            <FormButton className="rounded-md border px-3 py-1.5 font-medium hover:bg-accent">
              Override
            </FormButton>
          </form>
        </details>
      </section>

      <section className="rounded-lg border bg-card p-4">
        <h2 className="font-medium">Customer</h2>
        <p className="mt-1 text-sm">{order.customer_name || "—"}</p>
        <p className="text-sm">
          <a href={`tel:${order.phone_raw}`} className="underline">
            {order.phone_raw}
          </a>
          {wa && (
            <a href={wa} target="_blank" rel="noreferrer" className="ml-3 text-green-700 underline">
              WhatsApp
            </a>
          )}
        </p>
        <p className="text-sm text-muted-foreground">
          {order.address}, {order.city}
        </p>
        {customer && (
          <p className="mt-2 text-sm text-muted-foreground">
            History: {customer.orders_count} orders · {customer.delivered_count} delivered ·{" "}
            {customer.returned_count} returned · {customer.refused_count} refused
          </p>
        )}
        {customer?.blacklisted && (
          <p className="mt-1 text-sm text-destructive">Blacklisted: {customer.blacklist_reason}</p>
        )}
        {order.customer_id && (
          <form action={blacklistAction} className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <input type="hidden" name="blacklisted" value={customer?.blacklisted ? "0" : "1"} />
            {!customer?.blacklisted && (
              <input name="reason" placeholder="Reason" className="min-w-0 flex-1 rounded-md border px-2 py-1" />
            )}
            <FormButton className="rounded-md border px-3 py-1.5 font-medium hover:bg-accent">
              {customer?.blacklisted ? "Remove from blacklist" : "Blacklist this customer"}
            </FormButton>
          </form>
        )}
      </section>

      <section className="rounded-lg border bg-card p-4">
        <h2 className="font-medium">Items</h2>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="py-1">SKU / title</th>
                <th className="py-1">Qty</th>
                <th className="py-1">Unit price</th>
                <th className="py-1">On hand now</th>
              </tr>
            </thead>
            <tbody>
              {(lines ?? []).map((l) => (
                <tr key={l.id} className="border-t">
                  <td className="py-1">
                    {l.title} {l.sku && <span className="font-mono text-muted-foreground">({l.sku})</span>}
                  </td>
                  <td className="py-1">{l.qty}</td>
                  <td className="py-1">{formatPKR(l.unit_price)}</td>
                  <td className="py-1">
                    {l.variant_id ? (onHandByVariant.get(l.variant_id) ?? "—") : "unlinked"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Subtotal {formatPKR(order.subtotal)} + shipping {formatPKR(order.shipping)} − discount{" "}
          {formatPKR(order.discount)} = <strong>{formatPKR(order.total)}</strong> ({order.payment_type.toUpperCase()})
        </p>
      </section>

      <section className="rounded-lg border bg-card p-4">
        <h2 className="font-medium">Courier</h2>
        <form action={courierAction} className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <input
            name="courier"
            placeholder="Courier name"
            defaultValue={order.courier ?? ""}
            className="min-w-0 flex-1 rounded-md border px-2 py-1"
          />
          <input
            name="trackingNo"
            placeholder="Tracking no"
            defaultValue={order.tracking_no ?? ""}
            className="min-w-0 flex-1 rounded-md border px-2 py-1"
          />
          <FormButton className="rounded-md border px-3 py-1.5 font-medium hover:bg-accent">
            Save
          </FormButton>
        </form>
        {status === "ready_for_pickup" && (
          <form action={bookPostExAction} className="mt-2">
            <FormButton className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-accent">
              Book with PostEx
            </FormButton>
          </form>
        )}
      </section>

      <section className="rounded-lg border bg-card p-4">
        <h2 className="font-medium">Notes</h2>
        <form action={notesAction} className="mt-2 space-y-2 text-sm">
          <textarea
            name="notes"
            defaultValue={order.notes}
            rows={3}
            className="w-full rounded-md border px-2 py-1"
          />
          <FormButton className="rounded-md border px-3 py-1.5 font-medium hover:bg-accent">
            Save notes
          </FormButton>
        </form>
      </section>

      <section className="rounded-lg border bg-card p-4">
        <h2 className="font-medium">Status history</h2>
        <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
          {(history ?? []).map((h, i) => (
            <li key={i}>
              {toKarachiTime(h.created_at)} — {h.from_status ? STATUS_LABELS[h.from_status as OnlineOrderStatus] : "created"}{" "}
              → {STATUS_LABELS[h.to_status as OnlineOrderStatus]}
              {h.changed_by && ` by ${nameByUserId.get(h.changed_by) ?? "someone"}`}
              {h.note && ` — ${h.note}`}
            </li>
          ))}
          {(history ?? []).length === 0 && <li>No status changes yet.</li>}
        </ul>
      </section>
    </main>
  );
}
