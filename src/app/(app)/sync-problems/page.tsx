import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { toKarachiTime } from "@/lib/karachi-time";
import { markResolved, pushOurNumber } from "./actions";
import { FormButton } from "@/components/form-button";

export default async function SyncProblemsPage() {
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();
  const { data: problems } = await supabase
    .from("sync_problems")
    .select("id, variant_id, our_qty, shopify_qty, reason, found_at, resolved_at")
    .eq("store_id", storeId)
    .order("found_at", { ascending: false });

  const variantIds = [...new Set((problems ?? []).map((p) => p.variant_id).filter(Boolean))];
  const { data: variantRows } = await supabase
    .from("variants")
    .select("id, sku, color, size, products(name)")
    .in("id", variantIds.length > 0 ? (variantIds as string[]) : [""]);
  const variantById = new Map((variantRows ?? []).map((v) => [v.id, v]));

  async function pushAction(formData: FormData) {
    "use server";
    await pushOurNumber(String(formData.get("variantId")));
  }

  async function resolveAction(formData: FormData) {
    "use server";
    await markResolved(
      String(formData.get("problemId")),
      String(formData.get("resolution") ?? "resolved"),
    );
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-xl font-semibold">Sync problems</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Shows when TillOrbit&apos;s stock number does not match Shopify&apos;s, or when a Shopify order has
          an item we don&apos;t recognize. Fix these so your website always shows the right stock.
        </p>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-muted-foreground">
            <tr>
              <th className="px-4 py-2">Item</th>
              <th className="px-4 py-2">Our qty</th>
              <th className="px-4 py-2">Shopify qty</th>
              <th className="px-4 py-2">Reason</th>
              <th className="px-4 py-2">Found</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {(problems ?? []).map((p) => {
              const v = p.variant_id ? variantById.get(p.variant_id) : null;
              return (
                <tr key={p.id} className="border-t">
                  <td className="px-4 py-2">
                    {v ? `${v.products?.name} — ${v.color}/${v.size} (${v.sku})` : "Unknown SKU"}
                  </td>
                  <td className="px-4 py-2">{p.our_qty ?? "—"}</td>
                  <td className="px-4 py-2">{p.shopify_qty ?? "—"}</td>
                  <td className="px-4 py-2">{p.reason}</td>
                  <td className="px-4 py-2 whitespace-nowrap">{toKarachiTime(p.found_at)}</td>
                  <td className="px-4 py-2">
                    {p.resolved_at ? "Resolved" : "Open"}
                  </td>
                  <td className="px-4 py-2">
                    {!p.resolved_at && (
                      <div className="flex gap-2">
                        {p.variant_id && (
                          <form action={pushAction}>
                            <input type="hidden" name="variantId" value={p.variant_id} />
                            <FormButton className="text-xs text-foreground hover:underline">
                              Push our number
                            </FormButton>
                          </form>
                        )}
                        <form action={resolveAction}>
                          <input type="hidden" name="problemId" value={p.id} />
                          <input type="hidden" name="resolution" value="manually resolved" />
                          <FormButton className="text-xs text-foreground hover:underline">
                            Mark resolved
                          </FormButton>
                        </form>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {(problems ?? []).length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">
                  No sync problems.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
