import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toCsv } from "@/lib/csv";
import { karachiDateString } from "@/lib/karachi-time";
import type { Database } from "@/lib/supabase/database.types";

type Admin = SupabaseClient<Database>;

// SPEC §11: "nightly export of key tables" — the core business data
// a store would actually need to recover or audit from, not every
// table (system/integration tables like webhook_events or sync_queue
// are operational plumbing, not business records worth backing up).
export const BACKUP_TABLES = [
  "products",
  "variants",
  "variant_barcodes",
  "stock_levels",
  "stock_movements",
  "sales",
  "sale_lines",
  "sale_payments",
  "returns",
  "return_lines",
  "customers",
  "online_orders",
  "online_order_lines",
] as const;

function rowsToCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  return toCsv([headers, ...rows.map((r) => headers.map((h) => r[h] as string | number))]);
}

async function fetchTableCsv(
  admin: Admin,
  table: (typeof BACKUP_TABLES)[number],
  storeId: string,
): Promise<string> {
  const { data } = await admin.from(table).select("*").eq("store_id", storeId);
  return rowsToCsv((data ?? []) as Record<string, unknown>[]);
}

/**
 * Builds one combined, human-readable text backup (all key tables,
 * each as a CSV section) for the owner's on-demand "Download backup"
 * button (SPEC §11) — generated fresh on request, no Storage round
 * trip needed.
 */
export async function buildCombinedBackupText(admin: Admin, storeId: string): Promise<string> {
  const sections = await Promise.all(
    BACKUP_TABLES.map(async (table) => {
      const csv = await fetchTableCsv(admin, table, storeId);
      return `=== ${table} ===\n${csv || "(no rows)"}\n`;
    }),
  );
  return sections.join("\n");
}

/**
 * The automated nightly job (SPEC §11): one CSV file per key table,
 * uploaded to the private 'backups' Storage bucket at
 * `{storeId}/{date}/{table}.csv`.
 */
export async function exportStoreBackupToStorage(
  admin: Admin,
  storeId: string,
): Promise<{ date: string; files: string[] }> {
  const date = karachiDateString();
  const files: string[] = [];

  for (const table of BACKUP_TABLES) {
    const csv = await fetchTableCsv(admin, table, storeId);
    const path = `${storeId}/${date}/${table}.csv`;
    const { error } = await admin.storage
      .from("backups")
      .upload(path, csv, { contentType: "text/csv", upsert: true });
    if (!error) files.push(path);
  }

  return { date, files };
}
