import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyShopifyWebhookHmac } from "@/lib/shopify-hmac";
import {
  processOrderCancelled,
  processOrderCreate,
  processOrderUpdated,
  type ShopifyOrderPayload,
} from "@/lib/shopify-orders";

/**
 * Shopify orders webhook (SPEC §7.4). Shopify calls this directly, so
 * there is no user session — everything here runs with the admin
 * (service_role) client. Steps, in order:
 *   1. Verify the HMAC signature against the raw body (invalid -> 401,
 *      nothing stored — SPEC edge case: never trust an unverified body).
 *   2. Save to webhook_events, deduped by Shopify's own webhook id
 *      (edge case 5: a webhook delivered twice is ignored).
 *   3. Process by topic.
 * Always returns fast with 200 once verified/deduped — Shopify retries
 * on non-2xx, which would otherwise cause duplicate processing.
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const shopDomain = request.headers.get("x-shopify-shop-domain");
  const topic = request.headers.get("x-shopify-topic");
  const webhookId = request.headers.get("x-shopify-webhook-id");
  const hmacHeader = request.headers.get("x-shopify-hmac-sha256");

  if (!shopDomain || !topic || !webhookId) {
    return NextResponse.json({ error: "Missing required headers" }, { status: 400 });
  }

  const admin = createAdminClient();

  const { data: connection } = await admin
    .from("shopify_connections")
    .select("store_id")
    .eq("shop_domain", shopDomain)
    .maybeSingle();
  if (!connection) {
    return NextResponse.json({ error: "Unknown shop" }, { status: 404 });
  }
  const storeId = connection.store_id;

  const { data: clientSecret } = await admin.rpc("get_shopify_client_secret", {
    p_store_id: storeId,
  });
  if (!clientSecret || !verifyShopifyWebhookHmac(rawBody, hmacHeader, clientSecret)) {
    return NextResponse.json({ error: "Invalid HMAC signature" }, { status: 401 });
  }

  const payload = JSON.parse(rawBody) as ShopifyOrderPayload;

  const { data: inserted } = await admin
    .from("webhook_events")
    .upsert(
      {
        store_id: storeId,
        topic,
        external_id: String(payload.id ?? ""),
        webhook_id: webhookId,
        payload: payload as never,
      },
      { onConflict: "store_id,webhook_id", ignoreDuplicates: true },
    )
    .select("id")
    .maybeSingle();

  if (!inserted) {
    // Already processed this exact webhook delivery.
    return NextResponse.json({ ok: true, duplicate: true });
  }

  try {
    switch (topic) {
      case "orders/create":
        await processOrderCreate(storeId, payload);
        break;
      case "orders/cancelled":
        await processOrderCancelled(storeId, payload.id);
        break;
      case "orders/updated":
        await processOrderUpdated(storeId, payload);
        break;
      default:
        break;
    }
    await admin.from("webhook_events").update({ processed_at: new Date().toISOString() }).eq("id", inserted.id);
  } catch (err) {
    await admin
      .from("webhook_events")
      .update({ error: err instanceof Error ? err.message : "unknown error" })
      .eq("id", inserted.id);
  }

  return NextResponse.json({ ok: true });
}
