// @vitest-environment node
//
// BUILD_PLAN.md task 8.5: the PostEx tracking poll's status-update
// logic. Mocks only trackPostExOrder (the real external PostEx call —
// no real merchant account/token exists yet, see docs/SPEC_POSTEX.md)
// and runs everything else against the real linked Supabase dev
// project, same philosophy as src/lib/shopify.test.ts mocking only
// fetch. Skips quietly if .env.local isn't present.
import { existsSync, readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

function loadDotEnvLocal() {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) return;
  if (!existsSync(".env.local")) return;
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const match = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (match) process.env[match[1]] ??= match[2];
  }
}
loadDotEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasEnv = Boolean(url && serviceKey);

vi.mock("@/lib/postex", async () => {
  const actual = await vi.importActual<typeof import("@/lib/postex")>("@/lib/postex");
  return { ...actual, trackPostExOrder: vi.fn() };
});

describe.skipIf(!hasEnv)("postex-sync: tracking poll updates status", () => {
  let admin: SupabaseClient;
  let store: { id: string };

  beforeAll(async () => {
    admin = createClient(url!, serviceKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: s } = await admin
      .from("stores")
      .insert({ name: "PostEx Sync Invariant Store", short_code: "PSI" })
      .select()
      .single();
    store = s!;

    const { data: secretId } = await admin.rpc("create_postex_vault_secret", {
      p_secret: "fake-merchant-token",
      p_description: "test",
    });
    await admin.from("postex_connections").insert({
      store_id: store.id,
      merchant_token_ref: secretId,
      status: "connected",
    });
  }, 30000);

  afterEach(() => vi.clearAllMocks());

  afterAll(async () => {
    if (!hasEnv) return;
    await admin.from("order_status_history").delete().eq("store_id", store.id);
    await admin.from("online_orders").delete().eq("store_id", store.id);
    await admin.from("postex_connections").delete().eq("store_id", store.id);
    await admin.from("stores").delete().eq("id", store.id);
  }, 30000);

  async function makeOrder(shopifyOrderId: string) {
    const { data: order } = await admin
      .from("online_orders")
      .insert({
        store_id: store.id,
        shopify_order_id: shopifyOrderId,
        order_number: `#${shopifyOrderId}`,
        status: "with_courier",
        courier: "PostEx",
        tracking_no: "AWB-TEST-1",
        total: 2000,
      })
      .select()
      .single();
    return order!.id;
  }

  it("moves status to delivered when PostEx reports Delivered", async () => {
    const { trackPostExOrder } = await import("@/lib/postex");
    vi.mocked(trackPostExOrder).mockResolvedValue({
      trackingNumber: "AWB-TEST-1",
      status: "Delivered",
      history: [],
    });

    const { syncPostExTracking } = await import("@/lib/postex-sync");
    const orderId = await makeOrder("postex-sync-1");

    const results = await syncPostExTracking({ storeId: store.id });
    expect(results.some((r) => r.orderId === orderId && r.outcome === "updated to delivered")).toBe(
      true,
    );

    const { data: order } = await admin.from("online_orders").select("status").eq("id", orderId).single();
    expect(order!.status).toBe("delivered");
  });

  it("does not move status when PostEx reports Cancelled (SPEC §8.2: never move backwards automatically)", async () => {
    const { trackPostExOrder } = await import("@/lib/postex");
    vi.mocked(trackPostExOrder).mockResolvedValue({
      trackingNumber: "AWB-TEST-1",
      status: "Cancelled",
      history: [],
    });

    const { syncPostExTracking } = await import("@/lib/postex-sync");
    const orderId = await makeOrder("postex-sync-2");

    await syncPostExTracking({ storeId: store.id });

    const { data: order } = await admin.from("online_orders").select("status").eq("id", orderId).single();
    expect(order!.status).toBe("with_courier");
  });
});
