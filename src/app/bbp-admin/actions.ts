"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireBbpAdmin } from "@/lib/require-bbp-admin";
import { normalizeShortCode } from "@/lib/short-code";
import { writeAuditLog } from "@/lib/audit-log";

export async function createStore(formData: FormData) {
  await requireBbpAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const shortCodeRaw = String(formData.get("shortCode") ?? "");
  const ownerEmail = String(formData.get("ownerEmail") ?? "").trim();

  if (name.length < 2 || name.length > 120) {
    return { error: "Store name must be 2–120 characters." };
  }
  const shortCode = normalizeShortCode(shortCodeRaw);
  if (!shortCode) {
    return { error: "Short code must be 2–5 letters (e.g. BZR)." };
  }
  if (!ownerEmail || !ownerEmail.includes("@")) {
    return { error: "Please enter a valid owner email." };
  }

  const admin = createAdminClient();

  // Invite (or reuse) the owner's auth account. Supabase returns the
  // existing user if this email is already registered.
  const { data: invited, error: inviteErr } =
    await admin.auth.admin.inviteUserByEmail(ownerEmail, {
      redirectTo: `${process.env.APP_URL}/auth/callback?next=/reset-password`,
    });

  let ownerUserId = invited?.user?.id;
  if (inviteErr) {
    const { data: existing } = await admin.auth.admin.listUsers();
    const match = existing?.users.find((u) => u.email === ownerEmail);
    if (!match) {
      return { error: `Could not invite owner: ${inviteErr.message}` };
    }
    ownerUserId = match.id;
  }

  const supabase = await createClient();
  const { data: newStore, error: createErr } = await supabase.rpc(
    "create_store_with_owner",
    {
      p_name: name,
      p_short_code: shortCode,
      p_owner_user_id: ownerUserId!,
    },
  );

  if (createErr) {
    if (createErr.message.includes("stores_short_code_key")) {
      return { error: "That short code is already used by another store." };
    }
    return { error: `Could not create store: ${createErr.message}` };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  await writeAuditLog(supabase, {
    storeId: newStore.id,
    userId: user?.id ?? null,
    action: "store_created",
    entity: "stores",
    entityId: newStore.id,
    after: { name, short_code: shortCode, owner_email: ownerEmail },
  });

  revalidatePath("/bbp-admin");
  return { success: `Store "${name}" created. Owner invited by email.` };
}

export async function setStoreStatus(
  storeId: string,
  status: "active" | "suspended",
) {
  await requireBbpAdmin();

  const supabase = await createClient();
  const { error } = await supabase
    .from("stores")
    .update({ status })
    .eq("id", storeId);

  if (error) {
    return { error: "Could not update store status." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  await writeAuditLog(supabase, {
    storeId,
    userId: user?.id ?? null,
    action: status === "suspended" ? "store_suspended" : "store_activated",
    entity: "stores",
    entityId: storeId,
    after: { status },
  });

  revalidatePath("/bbp-admin");
  return { success: true };
}
