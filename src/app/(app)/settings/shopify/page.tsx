import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStoreId } from "@/lib/current-store";
import { getShopifyAccessToken, testShopifyConnection } from "@/lib/shopify";
import { chooseShopifyLocation, connectShopify, registerWebhooks } from "./actions";
import { ImportButton } from "./import-button";
import { FormButton } from "@/components/form-button";

export default async function ShopifySettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const { message } = await searchParams;
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();
  const { data: isOwner } = await supabase.rpc("has_role", {
    p_store_id: storeId,
    p_roles: ["owner"],
  });
  if (!isOwner) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10 text-center text-sm text-muted-foreground">
        Only the store owner can manage the Shopify connection.
      </main>
    );
  }

  const { data: connection } = await supabase
    .from("shopify_connections")
    .select("shop_domain, status, last_error, shopify_location_id, connected_at")
    .eq("store_id", storeId)
    .maybeSingle();

  let locations: { id: string; name: string }[] = [];
  if (connection) {
    try {
      const admin = createAdminClient();
      // These two only depend on storeId, not on each other.
      const [{ data: full }, { data: clientSecret }] = await Promise.all([
        admin
          .from("shopify_connections")
          .select("shop_domain, client_id")
          .eq("store_id", storeId)
          .single(),
        admin.rpc("get_shopify_client_secret", { p_store_id: storeId }),
      ]);
      if (full && clientSecret) {
        const { accessToken } = await getShopifyAccessToken(
          full.shop_domain,
          full.client_id,
          clientSecret,
        );
        const test = await testShopifyConnection(full.shop_domain, accessToken);
        locations = test.locations;
      }
    } catch {
      // Shown via connection.status/last_error already; the location
      // picker just stays empty if Shopify can't be reached right now.
    }
  }

  async function connectAction(formData: FormData) {
    "use server";
    const result = await connectShopify(formData);
    const { redirect } = await import("next/navigation");
    const msg = result?.error ?? `Connected to ${result?.shopName}. Choose a location below.`;
    redirect(`/settings/shopify?message=${encodeURIComponent(msg)}`);
  }

  async function chooseLocationAction(formData: FormData) {
    "use server";
    const result = await chooseShopifyLocation(formData);
    const { redirect } = await import("next/navigation");
    redirect(
      `/settings/shopify?message=${encodeURIComponent(result?.error ?? "Location saved.")}`,
    );
  }

  async function registerWebhooksAction() {
    "use server";
    const result = await registerWebhooks();
    const { redirect } = await import("next/navigation");
    redirect(
      `/settings/shopify?message=${encodeURIComponent(result?.error ?? "Webhooks registered.")}`,
    );
  }

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-xl font-semibold">Settings — Shopify</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Connect your Shopify website here. Once connected, your stock numbers stay in sync both
          ways, and new website orders flow into the Online orders tab automatically.
        </p>
      </div>

      {message && (
        <p className="animate-in fade-in slide-in-from-top-1 duration-200 rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">{message}</p>
      )}

      {connection && (
        <section className="rounded-lg border bg-card p-4 text-sm">
          <p>
            Shop: <span className="font-medium">{connection.shop_domain}</span>
          </p>
          <p>
            Status:{" "}
            <span className={connection.status === "connected" ? "text-green-700" : "text-destructive"}>
              {connection.status}
            </span>
          </p>
          {connection.last_error && (
            <p className="text-destructive">Last error: {connection.last_error}</p>
          )}
          <p>Location: {connection.shopify_location_id ?? "Not chosen yet"}</p>
        </section>
      )}

      <section className="space-y-3 rounded-lg border bg-card p-4">
        <h2 className="font-medium">
          {connection ? "Reconnect / update credentials" : "Connect Shopify"}
        </h2>
        <form action={connectAction} className="space-y-3">
          <div>
            <label className="block text-sm font-medium">Shop domain</label>
            <input
              name="shopDomain"
              placeholder="bounzar.myshopify.com"
              defaultValue={connection?.shop_domain}
              className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium">Client ID</label>
            <input name="clientId" className="mt-1 w-full rounded-md border px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium">Client secret</label>
            <input
              name="clientSecret"
              type="password"
              className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
            />
          </div>
          <FormButton
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
            >
            Connect &amp; test
          </FormButton>
        </form>
      </section>

      {connection && (
        <>
          <section className="space-y-3 rounded-lg border bg-card p-4">
            <h2 className="font-medium">Choose location</h2>
            <form action={chooseLocationAction} className="flex items-center gap-2">
              <select
                name="locationId"
                defaultValue={connection.shopify_location_id ?? ""}
                className="w-full rounded-md border px-3 py-2 text-sm"
              >
                <option value="" disabled>
                  {locations.length > 0 ? "Choose a location" : "Could not load locations"}
                </option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              <FormButton
                className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent"
                >
                Save
              </FormButton>
            </form>
          </section>

          <section className="space-y-3 rounded-lg border bg-card p-4">
            <h2 className="font-medium">Webhooks</h2>
            <form action={registerWebhooksAction}>
              <FormButton
                className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent"
                >
                Register webhooks
              </FormButton>
            </form>
          </section>

          <section className="space-y-3 rounded-lg border bg-card p-4">
            <h2 className="font-medium">Import and link products</h2>
            <ImportButton />
          </section>
        </>
      )}
    </main>
  );
}
