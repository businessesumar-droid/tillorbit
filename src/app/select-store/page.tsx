import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../login/actions";
import { selectStore } from "./actions";

export default async function SelectStorePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_bbp_admin")
    .eq("user_id", user.id)
    .maybeSingle();

  const isBbpAdmin = profile?.is_bbp_admin ?? false;

  // RLS already limits this to: the user's own memberships, plus (for a
  // bbp_admin) every store, via the is_member() policy on stores.
  const { data: stores } = await supabase
    .from("stores")
    .select("id, name, status")
    .order("name");

  async function action(formData: FormData) {
    "use server";
    const result = await selectStore(formData);
    if (result?.error) {
      const { redirect } = await import("next/navigation");
      redirect(`/select-store?error=${encodeURIComponent(result.error)}`);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-sm space-y-6 rounded-lg border bg-white p-8 shadow-sm">
        <div>
          <h1 className="text-xl font-semibold">Choose a store</h1>
          <p className="text-sm text-gray-500">
            Pick which store you want to open.
          </p>
        </div>

        <ul className="space-y-2">
          {(stores ?? []).map((store) => (
            <li key={store.id}>
              <form action={action}>
                <input type="hidden" name="storeId" value={store.id} />
                <button
                  type="submit"
                  disabled={store.status === "suspended"}
                  className="flex w-full items-center justify-between rounded-md border px-4 py-3 text-left text-sm hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span>{store.name}</span>
                  {store.status === "suspended" && (
                    <span className="text-xs text-red-600">Suspended</span>
                  )}
                </button>
              </form>
            </li>
          ))}
          {(stores ?? []).length === 0 && (
            <p className="text-sm text-gray-500">No stores found.</p>
          )}
        </ul>

        {isBbpAdmin && (
          <a
            href="/bbp-admin"
            className="block text-center text-sm font-medium text-gray-900 hover:underline"
          >
            BBP Admin →
          </a>
        )}

        <form action={signOut}>
          <button
            type="submit"
            className="w-full text-center text-sm text-gray-500 hover:underline"
          >
            Log out
          </button>
        </form>
      </div>
    </main>
  );
}
