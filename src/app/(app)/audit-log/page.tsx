import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { karachiDayRangeUtc, toKarachiTime } from "@/lib/karachi-time";
import { FormButton } from "@/components/form-button";

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();

  let query = supabase
    .from("audit_log")
    .select("id, user_id, action, entity, entity_id, before, after, created_at")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (params.action) {
    query = query.eq("action", params.action);
  }
  if (params.from) {
    query = query.gte("created_at", karachiDayRangeUtc(params.from, params.from).fromUtc);
  }
  if (params.to) {
    query = query.lt("created_at", karachiDayRangeUtc(params.to, params.to).toExclusiveUtc);
  }

  const { data: rows, error } = await query;

  if (error) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10 text-center text-sm text-muted-foreground">
        Only the owner or manager can view the audit log.
      </main>
    );
  }

  const userIds = [...new Set((rows ?? []).map((r) => r.user_id).filter(Boolean))];
  const { data: profileRows } = await supabase
    .from("profiles")
    .select("user_id, full_name")
    .in("user_id", userIds.length > 0 ? (userIds as string[]) : [""]);
  const nameByUserId = new Map((profileRows ?? []).map((p) => [p.user_id, p.full_name]));

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-xl font-semibold">Audit log</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          A record of important changes — price changes, user role changes, stock adjustments, and
          more. Use it to check who did what, and when. You cannot delete or edit anything here.
        </p>
      </div>

      <form className="flex flex-wrap gap-3 text-sm">
        <input
          name="action"
          defaultValue={params.action}
          placeholder="Action (e.g. role_change)"
          className="rounded-md border px-3 py-2"
        />
        <input
          name="from"
          type="date"
          defaultValue={params.from}
          className="rounded-md border px-3 py-2"
        />
        <input
          name="to"
          type="date"
          defaultValue={params.to}
          className="rounded-md border px-3 py-2"
        />
        <FormButton
          className="rounded-md bg-primary px-4 py-2 font-medium text-white hover:bg-primary/90"
          >
          Filter
        </FormButton>
      </form>

      <div className="overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-muted-foreground">
            <tr>
              <th className="px-4 py-2">When</th>
              <th className="px-4 py-2">User</th>
              <th className="px-4 py-2">Action</th>
              <th className="px-4 py-2">Entity</th>
            </tr>
          </thead>
          <tbody>
            {(rows ?? []).map((row) => (
              <tr key={row.id} className="border-t align-top">
                <td className="px-4 py-2 whitespace-nowrap">
                  {toKarachiTime(row.created_at)}
                </td>
                <td className="px-4 py-2">
                  {row.user_id ? (nameByUserId.get(row.user_id) ?? "—") : "system"}
                </td>
                <td className="px-4 py-2">{row.action}</td>
                <td className="px-4 py-2">
                  {row.entity}
                  {row.entity_id ? ` (${row.entity_id.slice(0, 8)}…)` : ""}
                </td>
              </tr>
            ))}
            {(rows ?? []).length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">
                  No audit entries yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
