// @vitest-environment node
//
// BUILD_PLAN.md task 7.1: set_online_order_status enforces the SPEC.md
// §8.2 transition table, writes order_status_history, and only allows
// an out-of-table change via an audited override with a required note.
// Runs against the real linked Supabase dev project (see
// store-isolation.integration.test.ts for why this isn't mocked); skips
// quietly if .env.local isn't present.
import { existsSync, readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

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

describe.skipIf(!hasEnv)("online orders: set_online_order_status transitions", () => {
  let admin: SupabaseClient;
  let store: { id: string };
  let ownerId: string;
  let orderId: string;

  beforeAll(async () => {
    admin = createClient(url!, serviceKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: s } = await admin
      .from("stores")
      .insert({ name: "Online Orders Invariant Store", short_code: "OOI" })
      .select()
      .single();
    store = s!;

    const { data: owner } = await admin.auth.admin.createUser({
      email: "online-orders-invariant-owner@tillorbit.test",
      password: "Verify-Pass-123!",
      email_confirm: true,
    });
    ownerId = owner!.user!.id;
    await admin
      .from("store_members")
      .insert({ store_id: store.id, user_id: ownerId, role: "owner" });

    const { data: order } = await admin
      .from("online_orders")
      .insert({
        store_id: store.id,
        shopify_order_id: "test-order-1",
        order_number: "#1001",
        total: 5000,
      })
      .select()
      .single();
    orderId = order!.id;
  }, 30000);

  afterAll(async () => {
    if (!hasEnv) return;
    await admin.from("order_status_history").delete().eq("store_id", store.id);
    await admin.from("online_orders").delete().eq("store_id", store.id);
    await admin.from("audit_log").delete().eq("store_id", store.id);
    await admin.from("store_members").delete().eq("store_id", store.id);
    await admin.from("stores").delete().eq("id", store.id);
    await admin.auth.admin.deleteUser(ownerId);
  }, 30000);

  it("blocks a transition not in the §8.2 table", async () => {
    const { error } = await admin.rpc("set_online_order_status", {
      p_order_id: orderId,
      p_to_status: "delivered",
      p_changed_by: ownerId,
    });
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/not allowed/);
  });

  it("allows pending -> confirmed and writes status_history", async () => {
    const { data, error } = await admin.rpc("set_online_order_status", {
      p_order_id: orderId,
      p_to_status: "confirmed",
      p_changed_by: ownerId,
    });
    expect(error).toBeNull();
    expect(data.status).toBe("confirmed");

    const { data: history } = await admin
      .from("order_status_history")
      .select("from_status, to_status")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false })
      .limit(1);
    expect(history![0]).toEqual({ from_status: "pending", to_status: "confirmed" });
  });

  it("rejects an override without a note", async () => {
    const { error } = await admin.rpc("set_online_order_status", {
      p_order_id: orderId,
      p_to_status: "delivered",
      p_changed_by: ownerId,
      p_override: true,
    });
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/note is required/);
  });

  it("allows an out-of-table change via override with a note, and audits it", async () => {
    const { data, error } = await admin.rpc("set_online_order_status", {
      p_order_id: orderId,
      p_to_status: "delivered",
      p_changed_by: ownerId,
      p_note: "customer picked up directly, skipping courier step",
      p_override: true,
    });
    expect(error).toBeNull();
    expect(data.status).toBe("delivered");

    const { data: auditRows } = await admin
      .from("audit_log")
      .select("action, entity_id")
      .eq("store_id", store.id)
      .eq("action", "status_override");
    expect(auditRows).toHaveLength(1);
    expect(auditRows![0].entity_id).toBe(orderId);
  });

  it("blocks changes out of a final status (cancelled)", async () => {
    const { data: cancelOrder } = await admin
      .from("online_orders")
      .insert({
        store_id: store.id,
        shopify_order_id: "test-order-2",
        order_number: "#1002",
        status: "cancelled",
      })
      .select()
      .single();

    const { error } = await admin.rpc("set_online_order_status", {
      p_order_id: cancelOrder!.id,
      p_to_status: "pending",
      p_changed_by: ownerId,
    });
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/not allowed/);
  });
});
