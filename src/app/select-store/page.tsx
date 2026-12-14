import { redirect } from "next/navigation";
import { ChevronRight, ShieldCheck, Store } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { AuthCard } from "@/components/auth-card";
import { Badge } from "@/components/ui/badge";
import { signOut } from "../login/actions";
import { selectStore } from "./actions";
import { FormButton } from "@/components/form-button";

export default async function SelectStorePage() {
  const supabase = await createClient();

  // The stores list doesn't need the user's id (RLS filters it using the
  // session cookie already on the request), so it can go out alongside
  // the auth check instead of waiting for it to finish first.
  const [
    {
      data: { user },
    },
    // RLS already limits this to: the user's own memberships, plus (for a
    // bbp_admin) every store, via the is_member() policy on stores.
    { data: stores },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("stores").select("id, name, status").order("name"),
  ]);
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_bbp_admin")
    .eq("user_id", user.id)
    .maybeSingle();

  const isBbpAdmin = profile?.is_bbp_admin ?? false;

  async function action(formData: FormData) {
    "use server";
    const result = await selectStore(formData);
    if (result?.error) {
      const { redirect } = await import("next/navigation");
      redirect(`/select-store?error=${encodeURIComponent(result.error)}`);
    }
  }

  return (
    <AuthCard>
      <div>
        <h1 className="text-xl font-semibold">Choose a store</h1>
        <p className="text-sm text-muted-foreground">Pick which store you want to open.</p>
      </div>

      <ul className="space-y-2">
        {(stores ?? []).map((store) => (
          <li key={store.id}>
            <form action={action}>
              <input type="hidden" name="storeId" value={store.id} />
              <FormButton
                disabled={store.status === "suspended"}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-border px-4 py-3 text-left text-sm transition-colors hover:border-primary/40 hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="flex items-center gap-2.5">
                  <Store className="size-4 text-muted-foreground" />
                  {store.name}
                </span>
                {store.status === "suspended" ? (
                  <Badge variant="destructive">Suspended</Badge>
                ) : (
                  <ChevronRight className="size-4 text-muted-foreground" />
                )}
              </FormButton>
            </form>
          </li>
        ))}
        {(stores ?? []).length === 0 && (
          <p className="text-sm text-muted-foreground">No stores found.</p>
        )}
      </ul>

      {isBbpAdmin && (
        <a
          href="/bbp-admin"
          className="flex items-center justify-center gap-1.5 text-sm font-medium text-foreground hover:underline"
        >
          <ShieldCheck className="size-4" />
          BBP Admin
        </a>
      )}

      <form action={signOut}>
        <FormButton className="w-full text-center text-sm text-muted-foreground hover:underline">
          Log out
        </FormButton>
      </form>
    </AuthCard>
  );
}
