"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStoreId } from "@/lib/current-store";
import { requireStoreOwner } from "@/lib/require-store-owner";
import { normalizeShopDomain } from "@/lib/shopify-domain";
import {
  getShopifyAccessToken,
  registerShopifyWebhooks,
  testShopifyConnection,
  ShopifyApiError,
} from "@/lib/shopify";

export async function connectShopify(formData: FormData) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };
  await requireStoreOwner(storeId);

  const shopDomain = normalizeShopDomain(String(formData.get("shopDomain") ?? ""));
  const clientId = String(formData.get("clientId") ?? "").trim();
  const clientSecret = String(formData.get("clientSecret") ?? "").trim();

  if (!shopDomain) {
    return { error: "Enter a valid shop domain (e.g. bounzar.myshopify.com)." };
  }
  if (!clientId || !clientSecret) {
    return { error: "Enter the Client ID and Client secret." };
  }

  let accessToken: string;
  try {
    const token = await getShopifyAccessToken(shopDomain, clientId, clientSecret);
    accessToken = token.accessToken;
  } catch (err) {
    return {
      error: `Could not connect: ${err instanceof ShopifyApiError ? err.message : "check the domain and credentials."}`,
    };
  }

  let shopName: string;
  let locations: { id: string; name: string }[];
  try {
    const test = await testShopifyConnection(shopDomain, accessToken);
    shopName = test.shopName;
    locations = test.locations;
  } catch (err) {
    return {
      error: `Connected, but the test query failed: ${err instanceof Error ? err.message : "unknown error"}`,
    };
  }

  const admin = createAdminClient();
  const { data: secretId, error: vaultErr } = await admin.rpc(
    "create_shopify_vault_secret",
    { p_secret: clientSecret, p_description: `shopify-${storeId}` },
  );
  if (vaultErr) return { error: "Could not save the secret securely." };

  const { error: upsertErr } = await admin.from("shopify_connections").upsert(
    {
      store_id: storeId,
      shop_domain: shopDomain,
      client_id: clientId,
      client_secret_ref: secretId,
      status: "connected",
      last_error: null,
      connected_at: new Date().toISOString(),
    },
    { onConflict: "store_id" },
  );
  if (upsertErr) return { error: "Could not save the connection." };

  revalidatePath("/settings/shopify");
  return { success: true, shopName, locations };
}

export async function chooseShopifyLocation(formData: FormData) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };
  await requireStoreOwner(storeId);

  const locationId = String(formData.get("locationId") ?? "");
  if (!locationId) return { error: "Choose a location." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("shopify_connections")
    .update({ shopify_location_id: locationId })
    .eq("store_id", storeId);

  if (error) return { error: "Could not save the location." };
  revalidatePath("/settings/shopify");
  return { success: true };
}

export async function registerWebhooks() {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };
  await requireStoreOwner(storeId);

  const admin = createAdminClient();
  const { data: connection } = await admin
    .from("shopify_connections")
    .select("shop_domain, client_id")
    .eq("store_id", storeId)
    .maybeSingle();
  if (!connection) return { error: "Not connected yet." };

  const { data: clientSecret } = await admin.rpc("get_shopify_client_secret", {
    p_store_id: storeId,
  });
  if (!clientSecret) return { error: "Could not read the saved secret." };

  let accessToken: string;
  try {
    const token = await getShopifyAccessToken(
      connection.shop_domain,
      connection.client_id,
      clientSecret,
    );
    accessToken = token.accessToken;
  } catch {
    return { error: "Could not get an access token — check the connection." };
  }

  const callbackUrl = `${process.env.APP_URL}/api/shopify/webhook`;
  const results = await registerShopifyWebhooks(
    connection.shop_domain,
    accessToken,
    callbackUrl,
  );

  const failed = results.filter((r) => r.error);
  if (failed.length > 0) {
    await admin
      .from("shopify_connections")
      .update({
        status: "error",
        last_error: failed.map((f) => `${f.topic}: ${f.error}`).join("; "),
      })
      .eq("store_id", storeId);
    return { error: `Some webhooks failed: ${failed.map((f) => f.topic).join(", ")}` };
  }

  await admin
    .from("shopify_connections")
    .update({ status: "connected", last_error: null })
    .eq("store_id", storeId);

  revalidatePath("/settings/shopify");
  return { success: true };
}
