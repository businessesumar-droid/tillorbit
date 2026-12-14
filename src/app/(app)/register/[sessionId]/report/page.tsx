import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { formatPKR } from "@/lib/format-pkr";
import { toKarachiTime } from "@/lib/karachi-time";

export default async function RegisterReportPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();
  const { data: session } = await supabase
    .from("register_sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle();
  if (!session) notFound();

  // sales, payments, and movements all only depend on sessionId, not
  // on each other, so fetch them together.
  const [{ data: sales }, { data: payments }, { data: movements }] = await Promise.all([
    supabase.from("sales").select("id, total, discount_total").eq("session_id", sessionId),
    supabase
      .from("sale_payments")
      .select("method, amount, sales!inner(session_id)")
      .eq("sales.session_id", sessionId),
    supabase.from("cash_movements").select("type, amount").eq("session_id", sessionId),
  ]);

  const byMethod = (payments ?? []).reduce<Record<string, number>>((acc, p) => {
    acc[p.method] = (acc[p.method] ?? 0) + p.amount;
    return acc;
  }, {});
  const cashIn = (movements ?? [])
    .filter((m) => m.type === "in")
    .reduce((sum, m) => sum + m.amount, 0);
  const cashOut = (movements ?? [])
    .filter((m) => m.type === "out")
    .reduce((sum, m) => sum + m.amount, 0);

  const salesCount = sales?.length ?? 0;
  const totalDiscounts = (sales ?? []).reduce((sum, s) => sum + s.discount_total, 0);

  return (
    <main className="mx-auto max-w-lg space-y-6 px-4 py-10">
      <h1 className="text-xl font-semibold">Register close report</h1>
      <p className="text-sm text-muted-foreground">
        Opened {toKarachiTime(session.opened_at)} — Closed{" "}
        {session.closed_at ? toKarachiTime(session.closed_at) : "—"}
      </p>

      <div className="space-y-2 rounded-lg border bg-card p-4 text-sm">
        <div className="flex justify-between">
          <span>Sales count</span>
          <span>{salesCount}</span>
        </div>
        <div className="flex justify-between">
          <span>Discounts given</span>
          <span>{formatPKR(totalDiscounts)}</span>
        </div>
        <hr />
        {Object.entries(byMethod).map(([method, amount]) => (
          <div className="flex justify-between" key={method}>
            <span className="capitalize">{method.replace("_", " ")}</span>
            <span>{formatPKR(amount)}</span>
          </div>
        ))}
        <hr />
        <div className="flex justify-between">
          <span>Opening cash</span>
          <span>{formatPKR(session.opening_cash)}</span>
        </div>
        <div className="flex justify-between">
          <span>Cash in</span>
          <span>{formatPKR(cashIn)}</span>
        </div>
        <div className="flex justify-between">
          <span>Cash out</span>
          <span>-{formatPKR(cashOut)}</span>
        </div>
        <hr />
        <div className="flex justify-between font-medium">
          <span>Expected cash</span>
          <span>{formatPKR(session.expected_cash ?? 0)}</span>
        </div>
        <div className="flex justify-between font-medium">
          <span>Counted cash</span>
          <span>{formatPKR(session.counted_cash ?? 0)}</span>
        </div>
        <div className="flex justify-between font-semibold">
          <span>Difference</span>
          <span className={session.difference !== 0 ? "text-destructive" : "text-green-700"}>
            {formatPKR(session.difference ?? 0)}
          </span>
        </div>
      </div>
    </main>
  );
}
