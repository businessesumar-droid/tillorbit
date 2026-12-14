import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { toKarachiTime } from "@/lib/karachi-time";

export default async function StockHistoryPage({
  params,
}: {
  params: Promise<{ variantId: string }>;
}) {
  const { variantId } = await params;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();

  // The variant lookup and its movement history both only depend on
  // variantId, not on each other, so fetch them together.
  const [{ data: variant }, { data: movements }] = await Promise.all([
    supabase.from("variants").select("id, sku, color, size, products(name)").eq("id", variantId).maybeSingle(),
    supabase
      .from("stock_movements")
      .select("id, qty_change, reason, ref_type, ref_id, note, created_by, created_at")
      .eq("variant_id", variantId)
      .order("created_at", { ascending: true }),
  ]);
  if (!variant) notFound();

  const userIds = [
    ...new Set((movements ?? []).map((m) => m.created_by).filter(Boolean)),
  ];
  const { data: profileRows } = await supabase
    .from("profiles")
    .select("user_id, full_name")
    .in("user_id", userIds.length > 0 ? (userIds as string[]) : [""]);
  const nameByUserId = new Map((profileRows ?? []).map((p) => [p.user_id, p.full_name]));

  const rows = (movements ?? []).reduce<
    Array<NonNullable<typeof movements>[number] & { balanceAfter: number }>
  >((acc, m) => {
    const previousBalance = acc.length > 0 ? acc[acc.length - 1].balanceAfter : 0;
    acc.push({ ...m, balanceAfter: previousBalance + m.qty_change });
    return acc;
  }, []);

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <div>
        <Link href="/stock" className="text-sm text-muted-foreground hover:underline">
          ← Stock list
        </Link>
        <h1 className="mt-1 text-xl font-semibold">
          {variant.products?.name} — {variant.color} / {variant.size}
        </h1>
        <p className="font-mono text-sm text-muted-foreground">{variant.sku}</p>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-muted-foreground">
            <tr>
              <th className="px-4 py-2">Date</th>
              <th className="px-4 py-2">Reason</th>
              <th className="px-4 py-2">Qty change</th>
              <th className="px-4 py-2">Ref</th>
              <th className="px-4 py-2">User</th>
              <th className="px-4 py-2">Balance after</th>
            </tr>
          </thead>
          <tbody>
            {rows
              .slice()
              .reverse()
              .map((m) => (
                <tr key={m.id} className="border-t">
                  <td className="px-4 py-2 whitespace-nowrap">
                    {toKarachiTime(m.created_at)}
                  </td>
                  <td className="px-4 py-2">{m.reason}</td>
                  <td
                    className={`px-4 py-2 ${m.qty_change < 0 ? "text-destructive" : "text-green-700"}`}
                  >
                    {m.qty_change > 0 ? "+" : ""}
                    {m.qty_change}
                  </td>
                  <td className="px-4 py-2">
                    {m.ref_type}
                    {m.ref_id ? ` (${m.ref_id.slice(0, 8)}…)` : ""}
                  </td>
                  <td className="px-4 py-2">
                    {m.created_by ? (nameByUserId.get(m.created_by) ?? "—") : "system"}
                  </td>
                  <td className="px-4 py-2 font-medium">{m.balanceAfter}</td>
                </tr>
              ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                  No movements yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
