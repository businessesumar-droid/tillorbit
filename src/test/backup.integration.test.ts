// @vitest-environment node
//
// BUILD_PLAN.md task 8.1: nightly backup export. Runs against the
// real linked Supabase dev project (real Storage bucket, not mocked —
// the whole point is proving the upload actually works); skips
// quietly if .env.local isn't present.
import { existsSync, readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BACKUP_TABLES, buildCombinedBackupText, exportStoreBackupToStorage } from "@/lib/backup";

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

describe.skipIf(!hasEnv)("backup: nightly export + on-demand download", () => {
  let admin: SupabaseClient;
  let store: { id: string };

  beforeAll(async () => {
    admin = createClient(url!, serviceKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: s } = await admin
      .from("stores")
      .insert({ name: "Backup Invariant Store", short_code: "BKI" })
      .select()
      .single();
    store = s!;

    const { data: product } = await admin
      .from("products")
      .insert({ store_id: store.id, name: "Backup Invariant Shoe" })
      .select()
      .single();

    await admin.from("variants").insert({
      store_id: store.id,
      product_id: product!.id,
      color: "Black",
      size: "40",
      sku: "BKI000001",
      cost_price: 1000,
      sale_price: 2000,
    });
  }, 30000);

  afterAll(async () => {
    if (!hasEnv) return;
    const { data: uploaded } = await admin.storage.from("backups").list(store.id);
    for (const dateFolder of uploaded ?? []) {
      const { data: files } = await admin.storage.from("backups").list(`${store.id}/${dateFolder.name}`);
      const paths = (files ?? []).map((f) => `${store.id}/${dateFolder.name}/${f.name}`);
      if (paths.length > 0) await admin.storage.from("backups").remove(paths);
    }
    await admin.from("variants").delete().eq("store_id", store.id);
    await admin.from("products").delete().eq("store_id", store.id);
    await admin.from("stores").delete().eq("id", store.id);
  }, 30000);

  it(
    "uploads one CSV per key table to the private backups bucket",
    async () => {
      const { date, files } = await exportStoreBackupToStorage(admin as never, store.id);
      expect(files).toHaveLength(BACKUP_TABLES.length);
      expect(files).toContain(`${store.id}/${date}/variants.csv`);

      const { data: downloaded } = await admin.storage
        .from("backups")
        .download(`${store.id}/${date}/variants.csv`);
      const text = await downloaded!.text();
      expect(text).toContain("BKI000001");
    },
    20000,
  );

  it(
    "builds a combined text backup with a section per table",
    async () => {
      const text = await buildCombinedBackupText(admin as never, store.id);
      expect(text).toContain("=== variants ===");
      expect(text).toContain("BKI000001");
      expect(text).toContain("=== products ===");
    },
    20000,
  );
});
