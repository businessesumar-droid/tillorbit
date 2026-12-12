"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStoreOwner } from "@/lib/require-store-owner";
import { isValidPin } from "@/lib/pin";
import { writeAuditLog } from "@/lib/audit-log";

const ROLES = ["owner", "manager", "cashier", "warehouse", "order_agent"] as const;
type Role = (typeof ROLES)[number];

function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

export async function inviteMember(formData: FormData) {
  const storeId = String(formData.get("storeId") ?? "");
  const email = String(formData.get("email") ?? "").trim();
  const role = String(formData.get("role") ?? "");

  await requireStoreOwner(storeId);

  if (!email || !email.includes("@")) {
    return { error: "Please enter a valid email." };
  }
  if (!isRole(role)) {
    return { error: "Please choose a role." };
  }

  const admin = createAdminClient();
  const { data: invited, error: inviteErr } =
    await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${process.env.APP_URL}/auth/callback?next=/reset-password`,
    });

  let userId = invited?.user?.id;
  if (inviteErr) {
    const { data: existing } = await admin.auth.admin.listUsers();
    const match = existing?.users.find((u) => u.email === email);
    if (!match) {
      return { error: `Could not invite: ${inviteErr.message}` };
    }
    userId = match.id;
  }

  const supabase = await createClient();
  const { error: insertErr } = await supabase.from("store_members").insert({
    store_id: storeId,
    user_id: userId!,
    role,
    active: true,
  });

  if (insertErr) {
    if (insertErr.message.includes("store_members_store_id_user_id_key")) {
      return { error: "That person is already a member of this store." };
    }
    return { error: `Could not add member: ${insertErr.message}` };
  }

  revalidatePath("/settings/users");
  return { success: `Invited ${email} as ${role}.` };
}

export async function updateMemberRole(formData: FormData) {
  const storeId = String(formData.get("storeId") ?? "");
  const memberId = String(formData.get("memberId") ?? "");
  const role = String(formData.get("role") ?? "");

  await requireStoreOwner(storeId);
  if (!isRole(role)) {
    return { error: "Please choose a valid role." };
  }

  const supabase = await createClient();
  const { data: before } = await supabase
    .from("store_members")
    .select("role")
    .eq("id", memberId)
    .maybeSingle();

  const { error } = await supabase
    .from("store_members")
    .update({ role })
    .eq("id", memberId)
    .eq("store_id", storeId);

  if (error) return { error: "Could not update role." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  await writeAuditLog(supabase, {
    storeId,
    userId: user?.id ?? null,
    action: "role_change",
    entity: "store_members",
    entityId: memberId,
    before: before ? { role: before.role } : null,
    after: { role },
  });

  revalidatePath("/settings/users");
  return { success: true };
}

export async function setMemberActive(formData: FormData) {
  const storeId = String(formData.get("storeId") ?? "");
  const memberId = String(formData.get("memberId") ?? "");
  const active = formData.get("active") === "true";

  await requireStoreOwner(storeId);

  const supabase = await createClient();
  const { error } = await supabase
    .from("store_members")
    .update({ active })
    .eq("id", memberId)
    .eq("store_id", storeId);

  if (error) return { error: "Could not update member." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  await writeAuditLog(supabase, {
    storeId,
    userId: user?.id ?? null,
    action: active ? "member_activated" : "member_deactivated",
    entity: "store_members",
    entityId: memberId,
  });

  revalidatePath("/settings/users");
  return { success: true };
}

export async function setMemberPin(formData: FormData) {
  const storeId = String(formData.get("storeId") ?? "");
  const memberId = String(formData.get("memberId") ?? "");
  const pin = String(formData.get("pin") ?? "");

  await requireStoreOwner(storeId);

  if (!isValidPin(pin)) {
    return { error: "PIN must be 4 to 6 digits." };
  }

  const supabase = await createClient();
  const { data: pinHash, error: hashErr } = await supabase.rpc("hash_pin", {
    p_pin: pin,
  });
  if (hashErr || !pinHash) {
    return { error: "Could not set PIN." };
  }

  const { error } = await supabase
    .from("store_members")
    .update({ pin_hash: pinHash })
    .eq("id", memberId)
    .eq("store_id", storeId);

  if (error) return { error: "Could not set PIN." };
  revalidatePath("/settings/users");
  return { success: "PIN updated." };
}
