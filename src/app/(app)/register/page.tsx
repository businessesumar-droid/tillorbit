import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { getCurrentMember } from "@/lib/current-member";
import { formatPKR } from "@/lib/format-pkr";
import { cashMovement, closeRegister, openRegister } from "./actions";
import { FormButton } from "@/components/form-button";

export default async function RegisterPage() {
  // storeId and member are independent lookups (member re-resolves the
  // store internally), so fetch them together instead of one after
  // the other.
  const [storeId, member] = await Promise.all([getCurrentStoreId(), getCurrentMember()]);
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: session } = await supabase
    .from("register_sessions")
    .select("id, opening_cash, opened_at")
    .eq("store_id", storeId)
    .eq("opened_by", user!.id)
    .eq("status", "open")
    .maybeSingle();

  if (!session) {
    async function openAction(formData: FormData) {
      "use server";
      const result = await openRegister(formData);
      if (result?.error) {
        const { redirect } = await import("next/navigation");
        redirect(`/register?error=${encodeURIComponent(result.error)}`);
      }
    }

    return (
      <main className="mx-auto max-w-sm space-y-6 px-4 py-10">
        <div>
          <h1 className="text-xl font-semibold">Open register</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Count the cash in the drawer and type it in here before you start selling. You cannot
            use the till (New sale) until the register is open.
          </p>
        </div>
        <form action={openAction} className="space-y-4">
          <div>
            <label className="block text-sm font-medium">Opening cash (Rs)</label>
            <input
              name="openingCash"
              type="number"
              min={0}
              defaultValue={0}
              className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
            />
          </div>
          <FormButton
            className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary/90"
            >
            Open register
          </FormButton>
        </form>
      </main>
    );
  }

  const { data: movements } = await supabase
    .from("cash_movements")
    .select("id, type, amount, reason, created_at")
    .eq("session_id", session.id)
    .order("created_at", { ascending: false });

  async function cashAction(formData: FormData) {
    "use server";
    formData.set("sessionId", session!.id);
    const result = await cashMovement(formData);
    if (result?.error) {
      const { redirect } = await import("next/navigation");
      redirect(`/register?error=${encodeURIComponent(result.error)}`);
    }
  }

  async function closeAction(formData: FormData) {
    "use server";
    formData.set("sessionId", session!.id);
    const result = await closeRegister(formData);
    if (result?.error) {
      const { redirect } = await import("next/navigation");
      redirect(`/register?error=${encodeURIComponent(result.error)}`);
    }
  }

  return (
    <main className="mx-auto max-w-2xl space-y-8 px-4 py-10">
      <div>
        <h1 className="text-xl font-semibold">Register — open</h1>
        <p className="text-sm text-muted-foreground">
          Opened with {formatPKR(session.opening_cash)}. Use this page to put money in or take money
          out of the drawer during the day (for example, change from the bank), and to close the
          till and count the cash at the end of the day.
        </p>
      </div>

      <section className="space-y-3 rounded-lg border bg-card p-4">
        <h2 className="font-medium">Cash in / cash out</h2>
        <form action={cashAction} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <select name="type" className="rounded-md border px-3 py-2 text-sm">
            <option value="in">Cash in</option>
            <option value="out">Cash out</option>
          </select>
          <input
            name="amount"
            type="number"
            min={1}
            placeholder="Amount"
            className="rounded-md border px-3 py-2 text-sm"
          />
          <input
            name="reason"
            placeholder="Reason"
            className="rounded-md border px-3 py-2 text-sm"
          />
          {member?.role === "cashier" && (
            <input
              name="pin"
              type="password"
              inputMode="numeric"
              maxLength={6}
              placeholder="Manager PIN"
              className="rounded-md border px-3 py-2 text-sm"
            />
          )}
          <FormButton
            className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-accent sm:col-span-4"
            >
            Save
          </FormButton>
        </form>

        <ul className="divide-y text-sm">
          {(movements ?? []).map((m) => (
            <li key={m.id} className="flex items-center justify-between py-1">
              <span>{m.reason}</span>
              <span className={m.type === "in" ? "text-green-700" : "text-destructive"}>
                {m.type === "in" ? "+" : "-"}
                {formatPKR(m.amount)}
              </span>
            </li>
          ))}
          {(movements ?? []).length === 0 && (
            <li className="py-1 text-muted-foreground">No cash in/out yet.</li>
          )}
        </ul>
      </section>

      <section className="space-y-3 rounded-lg border bg-card p-4">
        <h2 className="font-medium">Close register</h2>
        <form action={closeAction} className="space-y-3">
          <div>
            <label className="block text-sm font-medium">Counted cash (Rs)</label>
            <input
              name="countedCash"
              type="number"
              min={0}
              className="mt-1 w-40 rounded-md border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium">Note (optional)</label>
            <input name="note" className="mt-1 w-full rounded-md border px-3 py-2 text-sm" />
          </div>
          <FormButton
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
            >
            Close register
          </FormButton>
        </form>
      </section>
    </main>
  );
}
