import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { exportStoreBackupToStorage } from "@/lib/backup";

/**
 * Nightly backup export (SPEC §11), called by pg_cron/pg_net — see
 * trigger_nightly_backup() in the Level 8 migration. Same
 * CRON_SECRET-style bearer auth as /api/shopify/push-stock, but its
 * own secret (CRON_SECRET_BACKUP) so this and the Shopify retry job
 * can be rotated independently.
 */
export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET_BACKUP}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: stores } = await admin.from("stores").select("id").eq("status", "active");

  const results = [];
  for (const store of stores ?? []) {
    const result = await exportStoreBackupToStorage(admin, store.id);
    results.push({ storeId: store.id, ...result });
  }

  return NextResponse.json({ stores: results.length, results });
}
