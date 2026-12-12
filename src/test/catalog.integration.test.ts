// @vitest-environment node
//
// BUILD_PLAN.md task 2.5: SKU unique per store, two stores can share the
// same SKU text, and the variant-grid builder creates the right combos.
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
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasEnv = Boolean(url && anonKey && serviceKey);

describe.skipIf(!hasEnv)("catalog: SKU generation and variant grid", () => {
  const PASSWORD = "Verify-Pass-123!";
  let admin: SupabaseClient;
  let storeA: { id: string; short_code: string };
  let storeB: { id: string };
  let asOwnerA: SupabaseClient;
  let ownerAId: string;

  beforeAll(async () => {
    admin = createClient(url!, serviceKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: a } = await admin
      .from("stores")
      .insert({ name: "Catalog Test Store A", short_code: "CTA" })
      .select()
      .single();
    storeA = a!;

    const { data: b } = await admin
      .from("stores")
      .insert({ name: "Catalog Test Store B", short_code: "CTB" })
      .select()
      .single();
    storeB = b!;

    const { data: owner } = await admin.auth.admin.createUser({
      email: "catalog-owner-a@tillorbit.test",
      password: PASSWORD,
      email_confirm: true,
    });
    ownerAId = owner!.user!.id;
    await admin
      .from("store_members")
      .insert({ store_id: storeA.id, user_id: ownerAId, role: "owner" });

    asOwnerA = createClient(url!, anonKey!);
    await asOwnerA.auth.signInWithPassword({
      email: "catalog-owner-a@tillorbit.test",
      password: PASSWORD,
    });
  }, 30000);

  afterAll(async () => {
    if (!hasEnv) return;
    await admin.from("variant_barcodes").delete().in("store_id", [storeA.id, storeB.id]);
    await admin.from("variants").delete().in("store_id", [storeA.id, storeB.id]);
    await admin.from("products").delete().in("store_id", [storeA.id, storeB.id]);
    await admin.from("store_members").delete().eq("store_id", storeA.id);
    await admin.from("stores").delete().in("id", [storeA.id, storeB.id]);
    await admin.auth.admin.deleteUser(ownerAId);
  }, 30000);

  it("variant grid: creates one variant per color x size combo, with sequential SKUs and auto barcodes", async () => {
    const { data: product, error } = await asOwnerA.rpc(
      "create_product_with_variants",
      {
        p_store_id: storeA.id,
        p_name: "Test Shoe",
        p_category_id: null as unknown as string,
        p_description: null as unknown as string,
        p_default_cost: 1000,
        p_default_price: 2000,
        p_variants: [
          { color: "Black", size: "40" },
          { color: "Black", size: "41" },
          { color: "White", size: "40" },
        ],
      },
    );
    expect(error).toBeNull();

    const { data: variants } = await admin
      .from("variants")
      .select("id, sku")
      .eq("product_id", product!.id)
      .order("sku");

    expect(variants).toHaveLength(3);
    expect(variants!.map((v) => v.sku)).toEqual([
      "CTA000001",
      "CTA000002",
      "CTA000003",
    ]);

    const { data: barcodes } = await admin
      .from("variant_barcodes")
      .select("code")
      .in(
        "variant_id",
        variants!.map((v) => v.id),
      );
    expect(barcodes).toHaveLength(3);
    expect(new Set(barcodes!.map((b) => b.code))).toEqual(
      new Set(variants!.map((v) => v.sku)),
    );
  });

  it("SKU is unique per store: a duplicate SKU in the same store is rejected", async () => {
    const { data: product } = await admin
      .from("products")
      .insert({ store_id: storeA.id, name: "Dup Test Product" })
      .select()
      .single();

    await admin.from("variants").insert({
      store_id: storeA.id,
      product_id: product!.id,
      color: "Red",
      size: "42",
      sku: "CTA999999",
    });

    const { error } = await admin.from("variants").insert({
      store_id: storeA.id,
      product_id: product!.id,
      color: "Blue",
      size: "43",
      sku: "CTA999999",
    });

    expect(error).not.toBeNull();
    expect(error!.message).toContain("duplicate key");
  });

  it("two different stores can use the exact same SKU text", async () => {
    const { data: productB } = await admin
      .from("products")
      .insert({ store_id: storeB.id, name: "Store B Product" })
      .select()
      .single();

    const { error } = await admin.from("variants").insert({
      store_id: storeB.id,
      product_id: productB!.id,
      color: "Black",
      size: "40",
      sku: "CTA000001", // same text already used in Store A
    });

    expect(error).toBeNull();
  });
});
