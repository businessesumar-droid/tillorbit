"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { getCurrentMember } from "@/lib/current-member";
import { writeAuditLog } from "@/lib/audit-log";

const REASON_MAP: Record<string, string> = {
  damage: "adjust_damage",
  lost: "adjust_lost",
  count: "adjust_count",
  other: "adjust_other",
};

export async function submitStockAdjust(formData: FormData) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  const member = await getCurrentMember();
  if (!member || (member.role !== "owner" && member.role !== "manager" && member.role !== "warehouse")) {
    return { error: "You are not allowed to adjust stock." };
  }

  const variantId = String(formData.get("variantId") ?? "");
  const mode = String(formData.get("mode") ?? "delta");
  const value = Number(formData.get("value") ?? 0);
  const reasonKey = String(formData.get("reason") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  const pin = String(formData.get("pin") ?? "");

  if (!variantId) return { error: "Choose a variant." };
  const reason = REASON_MAP[reasonKey];
  if (!reason) return { error: "Choose a reason." };
  if (reasonKey === "other" && !note) {
    return { error: "A note is required for reason \"other\"." };
  }

  const supabase = await createClient();

  const { data: location } = await supabase
    .from("locations")
    .select("id")
    .eq("store_id", storeId)
    .eq("is_default", true)
    .maybeSingle();
  if (!location) return { error: "No default location found for this store." };

  const { data: stockRow } = await supabase
    .from("stock_levels")
    .select("on_hand")
    .eq("variant_id", variantId)
    .eq("location_id", location.id)
    .maybeSingle();
  const currentOnHand = stockRow?.on_hand ?? 0;

  const qtyChange = mode === "set" ? value - currentOnHand : value;
  if (!qtyChange) {
    return { error: "No change — the quantity is already that amount." };
  }

  let approvedByUserId: string | null = null;

  if (member.role === "warehouse") {
    if (!pin) {
      return { error: "A manager PIN is required for warehouse stock adjustments." };
    }
    const { data: pinResult, error: pinErr } = await supabase
      .rpc("check_manager_pin", { p_store_id: storeId, p_pin: pin })
      .single();
    if (pinErr || !pinResult?.approved) {
      if (pinResult?.error === "locked") {
        return { error: "Too many wrong PINs. Try again in 10 minutes." };
      }
      return { error: "Wrong manager PIN." };
    }
    const { data: approverMember } = await supabase
      .from("store_members")
      .select("user_id")
      .eq("id", pinResult.approver_member_id!)
      .maybeSingle();
    approvedByUserId = approverMember?.user_id ?? null;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.rpc("apply_stock_movement", {
    p_store_id: storeId,
    p_variant_id: variantId,
    p_location_id: location.id,
    p_qty_change: qtyChange,
    p_reason: reason as "adjust_damage",
    p_ref_type: "adjustment",
    p_ref_id: null as unknown as string,
    p_note: (note || null) as string,
    p_created_by: user!.id,
    p_approved_by: approvedByUserId as string,
  });

  if (error) return { error: `Could not adjust stock: ${error.message}` };

  await writeAuditLog(supabase, {
    storeId,
    userId: user?.id ?? null,
    action: "stock_adjustment",
    entity: "variants",
    entityId: variantId,
    after: { reason: reasonKey, qty_change: qtyChange, note },
  });

  return { success: `Stock adjusted by ${qtyChange > 0 ? "+" : ""}${qtyChange}.` };
}
