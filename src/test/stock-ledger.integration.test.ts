// @vitest-environment node
//
// BUILD_PLAN.md task 3.7: concurrent movements keep correct totals, and
// on_hand always equals the sum of movements. Runs against the real
// linked Supabase dev project (see store-isolation.integration.test.ts
// for why this isn't mocked); skips quietly if .env.local isn't present.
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
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasEnv = Boolean(url && anonKey && serviceKey);

describe.skipIf(!hasEnv)("stock ledger: apply_stock_movement", () => {
  let admin: SupabaseClient;
  let asOwner: SupabaseClient;
  let store: { id: string };
  let location: { id: string };
  let variant: { id: string };
  let ownerId: string;

  beforeAll(async () => {
    admin = createClient(url!, serviceKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: s } = await admin
      .from("stores")
      .insert({ name: "Ledger Test Store", short_code: "LGT" })
      .select()
      .single();
    store = s!;

    const { data: loc } = await admin
      .from("locations")
      .insert({ store_id: store.id, name: "Main", is_default: true })
      .select()
      .single();
    location = loc!;

    const { data: product } = await admin
      .from("products")
      .insert({ store_id: store.id, name: "Ledger Test Shoe" })
      .select()
      .single();

    const { data: v } = await admin
      .from("variants")
      .insert({
        store_id: store.id,
        product_id: product!.id,
        color: "Black",
        size: "40",
        sku: "LGT000001",
      })
      .select()
      .single();
    variant = v!;

    const { data: owner } = await admin.auth.admin.createUser({
      email: "ledger-owner@tillorbit.test",
      password: "Verify-Pass-123!",
      email_confirm: true,
    });
    ownerId = owner!.user!.id;
    await admin
      .from("store_members")
      .insert({ store_id: store.id, user_id: ownerId, role: "owner" });

    asOwner = createClient(url!, anonKey!);
    await asOwner.auth.signInWithPassword({
      email: "ledger-owner@tillorbit.test",
      password: "Verify-Pass-123!",
    });
  }, 30000);

  afterAll(async () => {
    if (!hasEnv) return;
    await admin.from("stock_movements").delete().eq("store_id", store.id);
    await admin.from("stock_levels").delete().eq("store_id", store.id);
    await admin.from("variants").delete().eq("store_id", store.id);
    await admin.from("products").delete().eq("store_id", store.id);
    await admin.from("store_members").delete().eq("store_id", store.id);
    await admin.from("locations").delete().eq("store_id", store.id);
    await admin.from("stores").delete().eq("id", store.id);
    await admin.auth.admin.deleteUser(ownerId);
  }, 30000);

  it("a single movement updates on_hand correctly", async () => {
    const { error } = await asOwner.rpc("apply_stock_movement", {
      p_store_id: store.id,
      p_variant_id: variant.id,
      p_location_id: location.id,
      p_qty_change: 10,
      p_reason: "stock_in",
      p_ref_type: "stock_in",
      p_ref_id: null as unknown as string,
      p_note: null as unknown as string,
      p_created_by: ownerId,
      p_approved_by: null as unknown as string,
    });
    expect(error).toBeNull();

    const { data: level } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id)
      .single();
    expect(level!.on_hand).toBe(10);
  });

  it("20 concurrent -1 movements never lose an update (row lock works)", async () => {
    const calls = Array.from({ length: 20 }, () =>
      asOwner.rpc("apply_stock_movement", {
        p_store_id: store.id,
        p_variant_id: variant.id,
        p_location_id: location.id,
        p_qty_change: -1,
        p_reason: "pos_sale",
        p_ref_type: "sale",
        p_ref_id: null as unknown as string,
        p_note: "concurrent test" as string,
        p_created_by: ownerId,
        p_approved_by: null as unknown as string,
      }),
    );
    const results = await Promise.all(calls);
    expect(results.every((r) => !r.error)).toBe(true);

    const { data: level } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id)
      .single();
    // Started at 10 (previous test), minus 20 => -10 exactly, not lost.
    expect(level!.on_hand).toBe(-10);
  });

  it("on_hand always equals the sum of movements", async () => {
    const { data: level } = await admin
      .from("stock_levels")
      .select("on_hand")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id)
      .single();

    const { data: movements } = await admin
      .from("stock_movements")
      .select("qty_change")
      .eq("variant_id", variant.id)
      .eq("location_id", location.id);

    const sum = movements!.reduce((s, m) => s + m.qty_change, 0);
    expect(level!.on_hand).toBe(sum);
    expect(movements).toHaveLength(21); // 1 stock_in + 20 sales
  });

  it("rejects a qty_change of 0", async () => {
    const { error } = await asOwner.rpc("apply_stock_movement", {
      p_store_id: store.id,
      p_variant_id: variant.id,
      p_location_id: location.id,
      p_qty_change: 0,
      p_reason: "adjust_other",
      p_ref_type: "adjustment",
      p_ref_id: null as unknown as string,
      p_note: "should fail" as string,
      p_created_by: ownerId,
      p_approved_by: null as unknown as string,
    });
    expect(error).not.toBeNull();
  });
});
