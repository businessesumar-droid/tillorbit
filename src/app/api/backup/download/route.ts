import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStoreId } from "@/lib/current-store";
import { buildCombinedBackupText } from "@/lib/backup";

/**
 * Owner's "Download backup" button (SPEC §11) — builds a fresh, full
 * text backup on demand (not the nightly Storage export, which is a
 * separate automated job for history/recovery).
 */
export async function GET() {
  const storeId = await getCurrentStoreId();
  if (!storeId) {
    return NextResponse.json({ error: "No current store." }, { status: 401 });
  }

  const supabase = await createClient();
  const { data: isOwner } = await supabase.rpc("has_role", {
    p_store_id: storeId,
    p_roles: ["owner"],
  });
  if (!isOwner) {
    return NextResponse.json({ error: "Only the store owner can download a backup." }, { status: 403 });
  }

  const admin = createAdminClient();
  const text = await buildCombinedBackupText(admin, storeId);

  return new NextResponse(text, {
    headers: {
      "Content-Type": "text/plain",
      "Content-Disposition": `attachment; filename="tillorbit-backup-${storeId}.txt"`,
    },
  });
}
