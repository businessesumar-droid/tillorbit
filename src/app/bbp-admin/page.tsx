import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../login/actions";
import { createStore, setStoreStatus } from "./actions";
import { FormButton } from "@/components/form-button";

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

  // Most recent sale date per store, for the "last sale" column — one
  // query across every store, reduced to the first (most recent) row
  // per store_id in JS rather than one query per store.
  const { data: recentSales } = await supabase
    .from("sales")
    .select("store_id, created_at")
    .order("created_at", { ascending: false });
  const lastSaleByStoreId = new Map<string, string>();
  for (const sale of recentSales ?? []) {
    if (!lastSaleByStoreId.has(sale.store_id)) {
      lastSaleByStoreId.set(sale.store_id, sale.created_at);
    }
  }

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
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">BBP Admin — Stores</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            For Backend Billion Pakistan only. Create a new store for a business using TillOrbit,
            see every store, and suspend one if needed.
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
