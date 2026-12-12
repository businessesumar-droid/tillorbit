import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { signOut } from "./login/actions";

export default async function Home() {
  const storeId = await getCurrentStoreId();
  if (!storeId) {
    redirect("/select-store");
  }

  const supabase = await createClient();
  const { data: store } = await supabase
    .from("stores")
    .select("name")
    .eq("id", storeId)
    .maybeSingle();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-gray-50 px-4">
      <div className="text-center">
        <h1 className="text-2xl font-semibold">{store?.name ?? "Home"}</h1>
        <p className="text-sm text-gray-500">
          TillOrbit — more screens coming soon.
        </p>
      </div>
      <form action={signOut}>
        <button
          type="submit"
          className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-gray-100"
        >
          Log out
        </button>
      </form>
    </main>
  );
}
