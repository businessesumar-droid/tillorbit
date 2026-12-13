import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { connectPostEx } from "./actions";

export default async function PostExSettingsPage() {
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();
  const { data: isOwner } = await supabase.rpc("has_role", {
    p_store_id: storeId,
    p_roles: ["owner"],
  });
  if (!isOwner) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10 text-center text-sm text-gray-500">
        Only the store owner can manage the PostEx connection.
      </main>
    );
  }

  const { data: connection } = await supabase
    .from("postex_connections")
    .select("status, connected_at, last_error")
    .eq("store_id", storeId)
    .maybeSingle();

  async function action(formData: FormData) {
    "use server";
    await connectPostEx(formData);
  }

  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-10">
      <h1 className="text-xl font-semibold">PostEx courier</h1>
      <p className="text-sm text-gray-600">
        PostEx books shipments and sends tracking updates for online orders. You need a PostEx
        merchant account first — sign up at postex.pk, then paste the API token from your
        dashboard here.
      </p>

      {connection?.status === "connected" ? (
        <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
          Connected.
        </p>
      ) : (
        <p className="rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-600">Not connected yet.</p>
      )}
      {connection?.last_error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{connection.last_error}</p>
      )}

      <form action={action} className="space-y-3">
        <div>
          <label className="block text-sm font-medium">PostEx merchant API token</label>
          <input
            name="merchantToken"
            type="password"
            className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
        >
          Save
        </button>
      </form>
    </main>
  );
}
