import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireBbpAdmin } from "@/lib/require-bbp-admin";
import { formatPKR } from "@/lib/format-pkr";
import { karachiDateString, karachiDayRangeUtc } from "@/lib/karachi-time";
import { Card } from "@/components/ui/card";
import { FormButton } from "@/components/form-button";
import { updateStoreProfile, updateStorePlan } from "../../actions";

type StatCard = { label: string; value: string };

export default async function BbpAdminStorePage({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<{ message?: string }>;
}) {
  await requireBbpAdmin();
  const { storeId } = await params;
  const query = await searchParams;

  const supabase = await createClient();
  const today = karachiDateString();
  const monthStart = today.slice(0, 7) + "-01";
  const { fromUtc: monthFromUtc, toExclusiveUtc: nowUtc } = karachiDayRangeUtc(
    monthStart,
    today,
  );

  // None of these eight queries depend on each other — only on
  // storeId — so they all go out together instead of waiting in line.
  const [
    { data: store },
    { count: membersCount },
    { data: allSales },
    { data: monthSales },
    { count: allOrdersCount },
    { data: variants },
    { count: syncProblemsCount },
    { data: members },
  ] = await Promise.all([
    supabase
      .from("stores")
      .select(
        "id, name, short_code, address, phone, ntn, status, plan, cashier_max_discount_pct, low_stock_threshold, created_at",
      )
      .eq("id", storeId)
      .maybeSingle(),
    supabase
      .from("store_members")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId),
    supabase.from("sales").select("total").eq("store_id", storeId),
    supabase
      .from("sales")
      .select("total")
      .eq("store_id", storeId)
      .gte("created_at", monthFromUtc)
      .lt("created_at", nowUtc),
    supabase
      .from("online_orders")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId),
    supabase
      .from("variants")
      .select("cost_price, stock_levels(on_hand)")
      .eq("store_id", storeId)
      .eq("status", "active"),
    supabase
      .from("sync_problems")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId)
      .is("resolved_at", null),
    supabase
      .from("store_members")
      .select("user_id, role, active")
      .eq("store_id", storeId)
      .order("created_at"),
  ]);
  if (!store) notFound();

  const allTimeSalesTotal = (allSales ?? []).reduce((sum, s) => sum + s.total, 0);
  const monthSalesTotal = (monthSales ?? []).reduce((sum, s) => sum + s.total, 0);
  const stockValueCost = (variants ?? []).reduce(
    (sum, v) => sum + (v.stock_levels?.[0]?.on_hand ?? 0) * v.cost_price,
    0,
  );

  const userIds = (members ?? []).map((m) => m.user_id);
  const { data: profileRows } = await supabase
    .from("profiles")
    .select("user_id, full_name")
    .in("user_id", userIds.length > 0 ? userIds : [""]);
  const nameByUserId = new Map((profileRows ?? []).map((p) => [p.user_id, p.full_name]));

  const cards: StatCard[] = [
    { label: "All-time sales", value: `${formatPKR(allTimeSalesTotal)} (${allSales?.length ?? 0})` },
    { label: "This month's sales", value: `${formatPKR(monthSalesTotal)} (${monthSales?.length ?? 0})` },
    { label: "Online orders (all time)", value: String(allOrdersCount ?? 0) },
    { label: "Stock value (cost)", value: formatPKR(stockValueCost) },
    { label: "Users", value: String(membersCount ?? 0) },
    { label: "Open sync problems", value: String(syncProblemsCount ?? 0) },
  ];

  async function saveProfile(formData: FormData) {
    "use server";
    formData.set("storeId", storeId);
    const result = await updateStoreProfile(formData);
    const { redirect } = await import("next/navigation");
    redirect(
      `/bbp-admin/stores/${storeId}?message=${encodeURIComponent(result?.success ?? result?.error ?? "")}`,
    );
  }

  async function savePlan(formData: FormData) {
    "use server";
    formData.set("storeId", storeId);
    await updateStorePlan(formData);
    const { redirect } = await import("next/navigation");
    redirect(`/bbp-admin/stores/${storeId}`);
  }

  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-10">
      <div>
        <Link
          href="/bbp-admin"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          All stores
        </Link>
        <div className="mt-2 flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">
              {store.name} <span className="text-muted-foreground">({store.short_code})</span>
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Created {new Date(store.created_at).toLocaleDateString()} ·{" "}
              <span className={store.status === "active" ? "text-green-700" : "text-destructive"}>
                {store.status}
              </span>
            </p>
          </div>
          <form action={savePlan} className="flex items-center gap-2">
            <select
              name="plan"
              defaultValue={store.plan}
              className="rounded-md border px-2 py-1.5 text-sm"
            >
              <option value="standard">Standard plan</option>
              <option value="growth">Growth plan</option>
              <option value="enterprise">Enterprise plan</option>
            </select>
            <FormButton className="rounded-md border px-2 py-1.5 text-sm hover:bg-accent">
              Save
            </FormButton>
          </form>
        </div>
      </div>

      {query.message && (
        <p className="animate-in fade-in slide-in-from-top-1 duration-200 rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">
          {query.message}
        </p>
      )}

      <section className="space-y-3">
        <h2 className="font-medium">This store&apos;s data</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {cards.map((card) => (
            <Card
              key={card.label}
              className="p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <p className="text-xs font-medium text-muted-foreground">{card.label}</p>
              <p className="mt-1 text-lg font-semibold tracking-tight">{card.value}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-lg border bg-card p-6">
        <h2 className="font-medium">Business details</h2>
        <p className="text-sm text-muted-foreground">
          For helping this store with support. The owner can also change these from their own
          Settings page.
        </p>
        <form action={saveProfile} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="text-muted-foreground">Store name</span>
            <input
              name="name"
              defaultValue={store.name}
              required
              className="w-full rounded-md border px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-muted-foreground">Address</span>
            <input
              name="address"
              defaultValue={store.address ?? ""}
              className="w-full rounded-md border px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-muted-foreground">Phone</span>
            <input
              name="phone"
              defaultValue={store.phone ?? ""}
              className="w-full rounded-md border px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-muted-foreground">NTN</span>
            <input
              name="ntn"
              defaultValue={store.ntn ?? ""}
              className="w-full rounded-md border px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-muted-foreground">Cashier max discount %</span>
            <input
              name="cashierMaxDiscountPct"
              type="number"
              min={0}
              max={100}
              defaultValue={store.cashier_max_discount_pct}
              className="w-full rounded-md border px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-muted-foreground">Low stock threshold</span>
            <input
              name="lowStockThreshold"
              type="number"
              min={0}
              defaultValue={store.low_stock_threshold}
              className="w-full rounded-md border px-3 py-2 text-sm"
            />
          </label>
          <FormButton
            className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary/90 sm:col-span-2"
          >
            Save
          </FormButton>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Users</h2>
        <div className="overflow-hidden rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Role</th>
                <th className="px-4 py-2">Active</th>
              </tr>
            </thead>
            <tbody>
              {(members ?? []).map((m) => (
                <tr key={m.user_id} className="border-t">
                  <td className="px-4 py-2">{nameByUserId.get(m.user_id) ?? "(pending)"}</td>
                  <td className="px-4 py-2">{m.role}</td>
                  <td className="px-4 py-2">
                    {m.active ? (
                      <span className="text-green-700">Active</span>
                    ) : (
                      <span className="text-destructive">Inactive</span>
                    )}
                  </td>
                </tr>
              ))}
              {(members ?? []).length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-muted-foreground">
                    No users yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
