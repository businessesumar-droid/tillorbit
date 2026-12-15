"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { writeAuditLog } from "@/lib/audit-log";

export async function updateBusinessProfile(formData: FormData) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  const supabase = await createClient();
  const { data: isOwner } = await supabase.rpc("has_role", {
    p_store_id: storeId,
    p_roles: ["owner"],
  });
  if (!isOwner) return { error: "Only the store owner can change business details." };

  const name = String(formData.get("name") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim() || null;
  const locationUrl = String(formData.get("locationUrl") ?? "").trim() || null;
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const ntn = String(formData.get("ntn") ?? "").trim() || null;
  const receiptFooter = String(formData.get("receiptFooter") ?? "").trim() || null;
  const defaultStockInProductId = String(formData.get("defaultStockInProductId") ?? "") || null;

  if (name.length < 2 || name.length > 120) {
    return { error: "Store name must be 2–120 characters." };
  }

  const { data: before } = await supabase
    .from("stores")
    .select("name, address, location_url, phone, ntn, receipt_footer, default_stock_in_product_id")
    .eq("id", storeId)
    .maybeSingle();

  const { error } = await supabase
    .from("stores")
    .update({
      name,
      address,
      location_url: locationUrl,
      phone,
      ntn,
      receipt_footer: receiptFooter,
      default_stock_in_product_id: defaultStockInProductId,
    })
    .eq("id", storeId);
  if (error) return { error: "Could not save business details." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  await writeAuditLog(supabase, {
    storeId,
    userId: user?.id ?? null,
    action: "settings_changed",
    entity: "stores",
    entityId: storeId,
    before,
    after: {
      name,
      address,
      location_url: locationUrl,
      phone,
      ntn,
      receipt_footer: receiptFooter,
      default_stock_in_product_id: defaultStockInProductId,
    },
  });

  return { success: "Business details saved." };
}
