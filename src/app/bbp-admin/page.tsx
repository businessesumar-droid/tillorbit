import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatPKR } from "@/lib/format-pkr";
import { karachiDateString } from "@/lib/karachi-time";
import { signOut } from "../login/actions";
import { createStore, setStoreStatus } from "./actions";
import { FormButton } from "@/components/form-button";
import { Card } from "@/components/ui/card";
import { SalesTrendChart } from "../(app)/reports/sales-trend-chart";
import { TopItemsChart } from "../(app)/reports/top-items-chart";

export default async function BbpAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();

  // The stores list doesn't depend on who's signed in (RLS uses the
  // session cookie already on the request), so it goes out alongside
  // the auth check instead of waiting for it to finish first.
  const [
    {
      data: { user },
    },
    { data: stores },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("stores")
      .select("id, name, short_code, status, created_at, store_members(count)")
      .order("created_at", { ascending: false }),
  ]);
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_bbp_admin")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!profile?.is_bbp_admin) redirect("/");

  const storeNameById = new Map((stores ?? []).map((s) => [s.id, s.name]));
  const today = karachiDateString();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
  const monthStart = today.slice(0, 7) + "-01";

  // Every store's sales, for the "last sale" column and the all-time
  // revenue-by-store chart, plus the last 30 days separately for the
  // platform-wide daily trend — independent of each other, so fetched
  // together.
  const [{ data: allSales }, { data: recentDailySales }] = await Promise.all([
    supabase.from("sales").select("store_id, total, created_at").order("created_at", { ascending: false }),
    supabase
      .from("sales")
      .select("total, created_at")
      .gte("created_at", thirtyDaysAgo.toISOString()),
  ]);

  const lastSaleByStoreId = new Map<string, string>();
  const revenueByStoreId = new Map<string, number>();
  let allTimeRevenue = 0;
  let thisMonthRevenue = 0;
  for (const sale of allSales ?? []) {
    if (!lastSaleByStoreId.has(sale.store_id)) {
      lastSaleByStoreId.set(sale.store_id, sale.created_at);
    }
    revenueByStoreId.set(sale.store_id, (revenueByStoreId.get(sale.store_id) ?? 0) + sale.total);
    allTimeRevenue += sale.total;
    if (karachiDateString(new Date(sale.created_at)) >= monthStart) {
      thisMonthRevenue += sale.total;
    }
  }

  const revenueByStore = [...revenueByStoreId.entries()]
    .map(([storeId, revenue]) => ({ name: storeNameById.get(storeId) ?? "Unknown store", revenue }))
    .sort((a, b) => b.revenue - a.revenue);

  const dailyTotalsMap = new Map<string, number>();
  for (const sale of recentDailySales ?? []) {
    const day = karachiDateString(new Date(sale.created_at));
    dailyTotalsMap.set(day, (dailyTotalsMap.get(day) ?? 0) + sale.total);
  }
  const platformDailyTotals: { date: string; total: number }[] = [];
  for (let d = new Date(thirtyDaysAgo); d <= new Date(`${today}T00:00:00+05:00`); d.setDate(d.getDate() + 1)) {
    const day = karachiDateString(d);
    platformDailyTotals.push({ date: day, total: dailyTotalsMap.get(day) ?? 0 });
  }

  const totalUsers = (stores ?? []).reduce((sum, s) => sum + (s.store_members?.[0]?.count ?? 0), 0);
  const activeStoreCount = (stores ?? []).filter((s) => s.status === "active").length;

  // leads has no RLS policy for the authenticated client by design
  // (see the migration) — only the service-role client can read it.
  const admin = createAdminClient();
  const { data: leads } = await admin
    .from("leads")
    .select("id, business_name, contact_name, email, phone, message, created_at")
    .order("created_at", { ascending: false })
    .limit(20);

  async function createAction(formData: FormData) {
    "use server";
    const result = await createStore(formData);
    const { redirect } = await import("next/navigation");
    const message = result?.success ?? result?.error ?? "";
    redirect(`/bbp-admin?message=${encodeURIComponent(message)}`);
  }

  async function toggleStatusAction(formData: FormData) {
    "use server";
    const storeId = String(formData.get("storeId"));
    const nextStatus = String(formData.get("nextStatus")) as
      | "active"
      | "suspended";
    await setStoreStatus(storeId, nextStatus);
    const { redirect } = await import("next/navigation");
    redirect("/bbp-admin");
  }

  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">BBP Admin — Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every store using TillOrbit, their combined revenue, and each store&apos;s own numbers
            — for Backend Billion Pakistan only.
          </p>
        </div>
        <form action={signOut}>
          <FormButton className="text-sm text-muted-foreground hover:underline">
            Log out
          </FormButton>
        </form>
      </div>

      {params.message && (
        <p className="animate-in fade-in slide-in-from-top-1 duration-200 rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">
          {params.message}
        </p>
      )}

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card className="p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <p className="text-xs font-medium text-muted-foreground">All-time platform revenue</p>
          <p className="mt-1 text-xl font-semibold tracking-tight">{formatPKR(allTimeRevenue)}</p>
        </Card>
        <Card className="p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <p className="text-xs font-medium text-muted-foreground">This month</p>
          <p className="mt-1 text-xl font-semibold tracking-tight">{formatPKR(thisMonthRevenue)}</p>
        </Card>
        <Card className="p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <p className="text-xs font-medium text-muted-foreground">Active stores</p>
          <p className="mt-1 text-xl font-semibold tracking-tight">
            {activeStoreCount} / {(stores ?? []).length}
          </p>
        </Card>
        <Card className="p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <p className="text-xs font-medium text-muted-foreground">Total users</p>
          <p className="mt-1 text-xl font-semibold tracking-tight">{totalUsers}</p>
        </Card>
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h2 className="font-medium">Platform sales — last 30 days</h2>
        <SalesTrendChart data={platformDailyTotals} />
      </section>

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h2 className="font-medium">Revenue by store (all time)</h2>
        <TopItemsChart data={revenueByStore} />
      </section>

      <section className="space-y-3 rounded-lg border bg-card p-6">
        <h2 className="font-medium">Leads from the website</h2>
        <p className="text-sm text-muted-foreground">
          People who filled in the &quot;Get started&quot; form on the TillOrbit website.
        </p>
        <div className="overflow-hidden rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-2">Business</th>
                <th className="px-4 py-2">Contact</th>
                <th className="px-4 py-2">Email / phone</th>
                <th className="px-4 py-2">Message</th>
                <th className="px-4 py-2">Received</th>
              </tr>
            </thead>
            <tbody>
              {(leads ?? []).map((lead) => (
                <tr key={lead.id} className="border-t align-top">
                  <td className="px-4 py-2 font-medium">{lead.business_name}</td>
                  <td className="px-4 py-2">{lead.contact_name}</td>
                  <td className="px-4 py-2">
                    <a href={`mailto:${lead.email}`} className="hover:underline">
                      {lead.email}
                    </a>
                    {lead.phone && <div className="text-muted-foreground">{lead.phone}</div>}
                  </td>
                  <td className="max-w-xs px-4 py-2 text-muted-foreground">
                    {lead.message ?? "—"}
                  </td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {new Date(lead.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
              {(leads ?? []).length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">
                    No leads yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3 rounded-lg border bg-card p-6">
        <h2 className="font-medium">Create a new store</h2>
        <form action={createAction} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            name="name"
            placeholder="Store name"
            required
            className="rounded-md border px-3 py-2 text-sm sm:col-span-1"
          />
          <input
            name="shortCode"
            placeholder="Short code (e.g. BZR)"
            required
            maxLength={5}
            className="rounded-md border px-3 py-2 text-sm sm:col-span-1"
          />
          <input
            name="ownerEmail"
            type="email"
            placeholder="Owner email"
            required
            className="rounded-md border px-3 py-2 text-sm sm:col-span-1"
          />
          <FormButton
            className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary/90 sm:col-span-3"
            >
            Create store + invite owner
          </FormButton>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">All stores</h2>
        <div className="overflow-hidden rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Code</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Users</th>
                <th className="px-4 py-2">Last sale</th>
                <th className="px-4 py-2">Created</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {(stores ?? []).map((store) => (
                <tr key={store.id} className="border-t">
                  <td className="px-4 py-2">
                    <Link href={`/bbp-admin/stores/${store.id}`} className="hover:underline">
                      {store.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2">{store.short_code}</td>
                  <td className="px-4 py-2">
                    <span
                      className={
                        store.status === "active"
                          ? "text-green-700"
                          : "text-destructive"
                      }
                    >
                      {store.status}
                    </span>
                  </td>
                  <td className="px-4 py-2">
                    {store.store_members?.[0]?.count ?? 0}
                  </td>
                  <td className="px-4 py-2">
                    {lastSaleByStoreId.has(store.id)
                      ? new Date(lastSaleByStoreId.get(store.id)!).toLocaleDateString()
                      : "—"}
                  </td>
                  <td className="px-4 py-2">
                    {new Date(store.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <form action={toggleStatusAction}>
                      <input type="hidden" name="storeId" value={store.id} />
                      <input
                        type="hidden"
                        name="nextStatus"
                        value={store.status === "active" ? "suspended" : "active"}
                      />
                      <FormButton
                        className="text-sm font-medium text-foreground hover:underline"
                        >
                        {store.status === "active" ? "Suspend" : "Activate"}
                      </FormButton>
                    </form>
                  </td>
                </tr>
              ))}
              {(stores ?? []).length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">
                    No stores yet.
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
