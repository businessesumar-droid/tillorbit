// @vitest-environment node
//
// SPEC.md §3.6 / BUILD_PLAN.md task 1.7: a user of Store A must never be
// able to read or write Store B's data, for every table. This runs
// against the REAL linked Supabase dev project (not a mock) — it is the
// only way to actually prove Row Level Security works. It needs
// .env.local, so it quietly skips if that isn't present (e.g. in an
// environment with no Supabase project configured).
import { existsSync, readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

function loadDotEnvLocal() {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) return; // already loaded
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

describe.skipIf(!hasEnv)("store isolation (RLS) — SPEC.md §3.6", () => {
  const PASSWORD = "Verify-Pass-123!";
  let admin: SupabaseClient;
  let storeA: { id: string };
  let storeB: { id: string };
  let userA: { id: string };
  let userB: { id: string };
  let asUserA: SupabaseClient;

  beforeAll(async () => {
    admin = createClient(url!, serviceKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: a } = await admin
      .from("stores")
      .insert({ name: "RLS Test Store A", short_code: "ISA" })
      .select()
      .single();
    storeA = a!;

    const { data: b } = await admin
      .from("stores")
      .insert({ name: "RLS Test Store B", short_code: "ISB" })
      .select()
      .single();
    storeB = b!;

    await admin.from("locations").insert([
      { store_id: storeA.id, name: "Main", is_default: true },
      { store_id: storeB.id, name: "Main", is_default: true },
    ]);

    const { data: ua } = await admin.auth.admin.createUser({
      email: "isolation-a@tillorbit.test",
      password: PASSWORD,
      email_confirm: true,
    });
    userA = ua!.user!;

    const { data: ub } = await admin.auth.admin.createUser({
      email: "isolation-b@tillorbit.test",
      password: PASSWORD,
      email_confirm: true,
    });
    userB = ub!.user!;

    await admin.from("store_members").insert([
      { store_id: storeA.id, user_id: userA.id, role: "owner" },
      { store_id: storeB.id, user_id: userB.id, role: "owner" },
    ]);

    asUserA = createClient(url!, anonKey!);
    await asUserA.auth.signInWithPassword({
      email: "isolation-a@tillorbit.test",
      password: PASSWORD,
    });
  }, 30000);

  afterAll(async () => {
    if (!hasEnv) return;
    await admin
      .from("store_members")
      .delete()
      .in("store_id", [storeA.id, storeB.id]);
    await admin.from("locations").delete().in("store_id", [storeA.id, storeB.id]);
    await admin.from("audit_log").delete().in("store_id", [storeA.id, storeB.id]);
    await admin.from("stores").delete().in("id", [storeA.id, storeB.id]);
    await admin.auth.admin.deleteUser(userA.id);
    await admin.auth.admin.deleteUser(userB.id);
  }, 30000);

  it("stores: user A sees only Store A, not Store B", async () => {
    const { data: all } = await asUserA.from("stores").select("id");
    expect((all ?? []).map((s) => s.id)).toContain(storeA.id);
    expect((all ?? []).map((s) => s.id)).not.toContain(storeB.id);

    const { data: direct } = await asUserA
      .from("stores")
      .select("id")
      .eq("id", storeB.id);
    expect(direct).toHaveLength(0);
  });

  it("stores: user A cannot update Store B", async () => {
    const { error, count } = await asUserA
      .from("stores")
      .update({ name: "hacked" }, { count: "exact" })
      .eq("id", storeB.id);
    expect(error).toBeNull();
    expect(count).toBe(0);
  });

  it("store_members: user A cannot read Store B's members", async () => {
    const { data } = await asUserA
      .from("store_members")
      .select("*")
      .eq("store_id", storeB.id);
    expect(data).toHaveLength(0);
  });

  it("store_members: user A cannot insert a member into Store B", async () => {
    const { error } = await asUserA.from("store_members").insert({
      store_id: storeB.id,
      user_id: userA.id,
      role: "manager",
    });
    expect(error).not.toBeNull();
  });

  it("locations: user A cannot read Store B's locations", async () => {
    const { data } = await asUserA
      .from("locations")
      .select("*")
      .eq("store_id", storeB.id);
    expect(data).toHaveLength(0);
  });

  it("locations: user A cannot insert a location into Store B", async () => {
    const { error } = await asUserA.from("locations").insert({
      store_id: storeB.id,
      name: "Sneaky",
    });
    expect(error).not.toBeNull();
  });

  it("audit_log: user A cannot insert into Store B's audit log", async () => {
    const { error } = await asUserA.from("audit_log").insert({
      store_id: storeB.id,
      action: "hack_attempt",
      entity: "test",
    });
    expect(error).not.toBeNull();
  });

  it("audit_log: user A cannot read Store B's audit log", async () => {
    // Seed one row as admin (bypasses RLS) so there's something to not-see.
    await admin
      .from("audit_log")
      .insert({ store_id: storeB.id, action: "seed", entity: "test" });
    const { data } = await asUserA
      .from("audit_log")
      .select("*")
      .eq("store_id", storeB.id);
    expect(data).toHaveLength(0);
  });

  it("profiles: user A cannot read user B's profile (no shared store)", async () => {
    const { data } = await asUserA
      .from("profiles")
      .select("*")
      .eq("user_id", userB.id);
    expect(data).toHaveLength(0);
  });
});
