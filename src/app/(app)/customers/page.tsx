import Link from "next/link";
import { redirect } from "next/navigation";
import { Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { EmptyState } from "@/components/empty-state";
import { FormButton } from "@/components/form-button";

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();
  let query = supabase
    .from("customers")
    .select("id, name, phone_raw, city, orders_count, delivered_count, returned_count, refused_count, blacklisted")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (params.q) {
    query = query.or(`name.ilike.%${params.q}%,phone_raw.ilike.%${params.q}%`);
  }

  const { data: customers } = await query;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-xl font-semibold">Customers</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Everyone who has ordered online or given a phone number at the till. Click a name to see
          their order history, or blacklist a customer who causes problems.
        </p>
      </div>

      <form className="flex gap-2 text-sm">
        <input
          name="q"
          defaultValue={params.q}
          placeholder="Search name or phone"
          className="flex-1 rounded-md border px-3 py-2"
        />
        <FormButton className="rounded-md bg-primary px-4 py-2 font-medium text-white">
          Search
        </FormButton>
      </form>

      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-muted-foreground">
            <tr>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Phone</th>
              <th className="px-4 py-2">City</th>
              <th className="px-4 py-2">Orders</th>
              <th className="px-4 py-2">Delivered</th>
              <th className="px-4 py-2">Returned</th>
              <th className="px-4 py-2">Refused</th>
              <th className="px-4 py-2">Blacklisted</th>
            </tr>
          </thead>
          <tbody>
            {(customers ?? []).map((c) => (
              <tr key={c.id} className="border-t">
                <td className="px-4 py-2">
                  <Link href={`/customers/${c.id}`} className="hover:underline">
                    {c.name || "—"}
                  </Link>
                </td>
                <td className="px-4 py-2">{c.phone_raw}</td>
                <td className="px-4 py-2">{c.city}</td>
                <td className="px-4 py-2">{c.orders_count}</td>
                <td className="px-4 py-2">{c.delivered_count}</td>
                <td className="px-4 py-2">{c.returned_count}</td>
                <td className="px-4 py-2">{c.refused_count}</td>
                <td className="px-4 py-2">
                  {c.blacklisted && (
                    <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-xs text-destructive">Yes</span>
                  )}
                </td>
              </tr>
            ))}
            {(customers ?? []).length === 0 && (
              <tr>
                <td colSpan={8}>
                  <EmptyState icon={Users} label="No customers found." />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
