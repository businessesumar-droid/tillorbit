import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { BACKUP_TABLES } from "@/lib/backup";

export default async function BackupSettingsPage() {
  const storeId = await getCurrentStoreId();
  if (!storeId) redirect("/select-store");

  const supabase = await createClient();
  const { data: isOwner } = await supabase.rpc("has_role", {
    p_store_id: storeId,
    p_roles: ["owner"],
  });
  if (!isOwner) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10 text-center text-sm text-muted-foreground">
        Only the store owner can download a backup.
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl space-y-6 px-4 py-10">
      <h1 className="text-xl font-semibold">Backup</h1>
      <p className="text-sm text-muted-foreground">
        Every night, TillOrbit saves a copy of your important data (products, stock, sales,
        returns, customers, and online orders) safely. You can also download a full copy right
        now.
      </p>
      <ul className="list-inside list-disc text-sm text-muted-foreground">
        {BACKUP_TABLES.map((t) => (
          <li key={t}>{t.replace(/_/g, " ")}</li>
        ))}
      </ul>
      <a
        href="/api/backup/download"
        className="inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
      >
        Download backup now
      </a>
    </main>
  );
}
