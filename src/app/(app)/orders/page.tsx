import Link from "next/link";
import { redirect } from "next/navigation";
import { ShoppingBag } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { formatPKR } from "@/lib/format-pkr";
import { toKarachiTime } from "@/lib/karachi-time";
import { EmptyState } from "@/components/empty-state";
import {
  ALLOWED_TRANSITIONS,
  ONLINE_ORDER_STATUSES,
  STATUS_LABELS,
  type OnlineOrderStatus,
} from "@/lib/online-order-status";
import { FormButton } from "@/components/form-button";
import { bulkChangeOrderStatus } from "./actions";

function formatAge(createdAt: string): string {
  const ms = Date.now() - new Date(createdAt).getTime();
  const hours = Math.floor(ms / (60 * 60 * 1000));
  if (hours < 1) return "<1 h";
  if (hours < 24) return `${hours} h`;
  return `${Math.floor(hours / 24)} d`;
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    stockProblem?: string;
    highCod?: string;
    blacklisted?: string;
  }>;
}) {
  const params = await searchParams;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();

  // These two only depend on storeId, not on each other.
  const [{ data: store }, { data: allOrders }] = await Promise.all([
    supabase.from("stores").select("high_cod_amount").eq("id", storeId).single(),
    supabase.from("online_orders").select("id, status").eq("store_id", storeId),
  ]);

  const statusCounts = new Map<string, number>();
  for (const o of allOrders ?? []) {
    statusCounts.set(o.status, (statusCounts.get(o.status) ?? 0) + 1);
  }

  const statusTab = (params.status ?? "pending") as OnlineOrderStatus | "all";

  let query = supabase
    .from("online_orders")
    .select(
      "id, order_number, created_at, customer_name, phone_raw, city, total, payment_type, fake_score, status, stock_problem, customers(blacklisted)",
    )
    .eq("store_id", storeId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (statusTab !== "all") query = query.eq("status", statusTab);
  if (params.stockProblem === "1") query = query.eq("stock_problem", true);
  if (params.highCod === "1") {
    query = query.eq("payment_type", "cod").gte("total", store?.high_cod_amount ?? 25000);
  }

  const { data: rows } = await query;
  const filtered =
    params.blacklisted === "1"
      ? (rows ?? []).filter((r) => r.customers?.blacklisted)
      : (rows ?? []);

  const orderIds = filtered.map((r) => r.id);
  const { data: lines } = await supabase
    .from("online_order_lines")
    .select("order_id, qty")
    .in("order_id", orderIds.length > 0 ? orderIds : [""]);
  const qtyByOrder = new Map<string, number>();
  for (const l of lines ?? []) {
    qtyByOrder.set(l.order_id, (qtyByOrder.get(l.order_id) ?? 0) + l.qty);
  }

  const bulkTargets = statusTab === "all" ? [] : ALLOWED_TRANSITIONS[statusTab];

  async function bulkAction(formData: FormData) {
    "use server";
    const orderIds = formData.getAll("orderIds").map(String);
    const toStatus = String(formData.get("toStatus")) as OnlineOrderStatus;
    const fromStatus = String(formData.get("fromStatus")) as OnlineOrderStatus;
    const result = await bulkChangeOrderStatus(orderIds, fromStatus, toStatus);
    if ("error" in result) throw new Error(result.error);
  }

  const csvParams = new URLSearchParams();
  if (statusTab !== "all") csvParams.set("status", statusTab);
  if (params.stockProblem === "1") csvParams.set("stockProblem", "1");
  if (params.highCod === "1") csvParams.set("highCod", "1");
  if (params.blacklisted === "1") csvParams.set("blacklisted", "1");

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Online orders</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Orders customers place on the website. Confirm new orders, update their status as they
            are packed and shipped, and watch for duplicate or fake orders.
          </p>
        </div>
        <a
          href={`/api/orders/csv?${csvParams.toString()}`}
          className="shrink-0 whitespace-nowrap rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent"
        >
          Export CSV
        </a>
      </div>

      <nav className="flex flex-wrap gap-2 text-sm">
        <Link
          href="/orders?status=all"
          className={`rounded-full px-3 py-1 ${statusTab === "all" ? "bg-primary text-white" : "bg-muted text-foreground"}`}
        >
          All ({allOrders?.length ?? 0})
        </Link>
        {ONLINE_ORDER_STATUSES.map((s) => (
          <Link
            key={s}
            href={`/orders?status=${s}`}
            className={`rounded-full px-3 py-1 ${statusTab === s ? "bg-primary text-white" : "bg-muted text-foreground"}`}
          >
            {STATUS_LABELS[s]} ({statusCounts.get(s) ?? 0})
          </Link>
        ))}
      </nav>

      <form className="flex flex-wrap items-center gap-4 text-sm">
        <input type="hidden" name="status" value={statusTab} />
        <label className="flex items-center gap-1">
          <input
            type="checkbox"
            name="stockProblem"
            value="1"
            defaultChecked={params.stockProblem === "1"}
          />
          Stock problem
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" name="highCod" value="1" defaultChecked={params.highCod === "1"} />
          High COD
        </label>
        <label className="flex items-center gap-1">
          <input
            type="checkbox"
            name="blacklisted"
            value="1"
            defaultChecked={params.blacklisted === "1"}
          />
          Blacklisted phone
        </label>
        <FormButton className="rounded-md bg-primary px-4 py-1.5 font-medium text-white">
          Apply filters
        </FormButton>
      </form>

      <form action={bulkAction} className="space-y-3">
        <input type="hidden" name="fromStatus" value={statusTab === "all" ? "" : statusTab} />
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-2"></th>
                <th className="px-4 py-2">Order</th>
                <th className="px-4 py-2">Date</th>
                <th className="px-4 py-2">Customer</th>
                <th className="px-4 py-2">Phone</th>
                <th className="px-4 py-2">City</th>
                <th className="px-4 py-2">Items</th>
                <th className="px-4 py-2">Total</th>
                <th className="px-4 py-2">Payment</th>
                <th className="px-4 py-2">Fake score</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Age</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => (
                <tr key={o.id} className="border-t">
                  <td className="px-4 py-2">
                    {bulkTargets.length > 0 && (
                      <input type="checkbox" name="orderIds" value={o.id} />
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <Link href={`/orders/${o.id}`} className="font-mono hover:underline">
                      {o.order_number}
                    </Link>
                    {o.stock_problem && (
                      <span className="ml-2 rounded bg-destructive/10 px-1.5 py-0.5 text-xs text-destructive">
                        Stock
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap">{toKarachiTime(o.created_at)}</td>
                  <td className="px-4 py-2">{o.customer_name || "—"}</td>
                  <td className="px-4 py-2">
                    {o.phone_raw}
                    {o.customers?.blacklisted && (
                      <span className="ml-2 rounded bg-destructive/10 px-1.5 py-0.5 text-xs text-destructive">
                        Blacklisted
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2">{o.city}</td>
                  <td className="px-4 py-2">{qtyByOrder.get(o.id) ?? 0}</td>
                  <td className="px-4 py-2">{formatPKR(o.total)}</td>
                  <td className="px-4 py-2 uppercase">{o.payment_type}</td>
                  <td className="px-4 py-2">
                    {o.fake_score > 0 ? (
                      <span
                        className={`rounded px-1.5 py-0.5 text-xs ${o.fake_score >= 60 ? "bg-destructive/10 text-destructive" : "bg-yellow-100 text-yellow-700"}`}
                      >
                        {o.fake_score}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-2">{STATUS_LABELS[o.status as OnlineOrderStatus]}</td>
                  <td className="px-4 py-2">{formatAge(o.created_at)}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={12}>
                    <EmptyState icon={ShoppingBag} label="No orders found." />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {bulkTargets.length > 0 && filtered.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span>Change selected orders to:</span>
            <select name="toStatus" className="rounded-md border px-3 py-1.5">
              {bulkTargets.map((t) => (
                <option key={t} value={t}>
                  {STATUS_LABELS[t]}
                </option>
              ))}
            </select>
            <FormButton className="rounded-md bg-primary px-4 py-1.5 font-medium text-white">
              Apply
            </FormButton>
          </div>
        )}
      </form>
    </main>
  );
}
