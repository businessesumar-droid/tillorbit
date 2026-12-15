"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStoreId } from "@/lib/current-store";
import { getCurrentMember } from "@/lib/current-member";
import { normalizePhonePK } from "@/lib/normalize-phone-pk";

export type CartLineInput = {
  variantId: string;
  qty: number;
  unitPrice: number;
  lineDiscount: number;
  onHandAtAdd: number;
};

export type PaymentInput = {
  method: "cash" | "card" | "bank_transfer" | "jazzcash" | "easypaisa" | "other" | "store_credit";
  amount: number;
  reference?: string;
};

export async function identifyStaffByPin(pin: string) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("identify_staff_by_pin", { p_store_id: storeId, p_pin: pin })
    .single();

  if (error || !data?.approved) {
    if (data?.error === "locked") {
      return { error: "Too many wrong PINs. Try again in 10 minutes." };
    }
    return { error: "Wrong PIN." };
  }

  return { success: true, name: data.full_name };
}

export async function completeSalePos(input: {
  sessionId: string;
  lines: CartLineInput[];
  payments: PaymentInput[];
  billDiscount: number;
  idempotencyKey: string;
  pin?: string;
  customerPhone?: string;
  counterStaffName?: string;
}) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  const member = await getCurrentMember();
  if (
    !member ||
    (member.role !== "owner" && member.role !== "manager" && member.role !== "cashier")
  ) {
    return { error: "You are not allowed to sell." };
  }

  if (input.lines.length === 0) return { error: "Cart is empty." };

  const supabase = await createClient();
  const { data: location } = await supabase
    .from("locations")
    .select("id")
    .eq("store_id", storeId)
    .eq("is_default", true)
    .maybeSingle();
  if (!location) return { error: "No default location found." };

  const { data: store } = await supabase
    .from("stores")
    .select("cashier_max_discount_pct")
    .eq("id", storeId)
    .maybeSingle();

  const subtotal = input.lines.reduce(
    (sum, l) => sum + l.qty * l.unitPrice - l.lineDiscount,
    0,
  );
  const totalDiscount =
    input.lines.reduce((sum, l) => sum + l.lineDiscount, 0) + input.billDiscount;
  const discountPct = subtotal > 0 ? (totalDiscount / (subtotal + totalDiscount)) * 100 : 0;
  const oversold = input.lines.some((l) => l.qty > l.onHandAtAdd);

  const needsPin =
    member.role === "cashier" &&
    (discountPct > (store?.cashier_max_discount_pct ?? 0) || oversold);

  let approvedByUserId: string | null = null;
  if (needsPin) {
    if (!input.pin) {
      return {
        error: oversold
          ? "Not enough stock — a manager PIN is required."
          : "Discount above your limit — a manager PIN is required.",
      };
    }
    const { data: pinResult, error: pinErr } = await supabase
      .rpc("check_manager_pin", { p_store_id: storeId, p_pin: input.pin })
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

  // SPEC §5.8: "Customer (optional): phone -> find/create customer."
  // Uses the admin client since any cashier can trigger this, but the
  // customers table's own write policies (migration 7.1) are scoped to
  // owner/manager/order_agent for the dedicated Customers screen.
  let customerId: string | null = null;
  const phoneRaw = input.customerPhone?.trim();
  if (phoneRaw) {
    const normalized = normalizePhonePK(phoneRaw);
    const customerKey = normalized ?? phoneRaw.replace(/\D/g, "");
    if (customerKey) {
      const admin = createAdminClient();
      const { data: existing } = await admin
        .from("customers")
        .select("id")
        .eq("store_id", storeId)
        .eq("phone_normalized", customerKey)
        .maybeSingle();
      if (existing) {
        customerId = existing.id;
      } else {
        const { data: created } = await admin
          .from("customers")
          .insert({ store_id: storeId, phone_normalized: customerKey, phone_raw: phoneRaw })
          .select("id")
          .single();
        customerId = created?.id ?? null;
      }
    }
  }

  const { data: sale, error } = await supabase.rpc("complete_sale", {
    p_store_id: storeId,
    p_location_id: location.id,
    p_session_id: input.sessionId,
    p_cashier_id: user!.id,
    p_customer_id: customerId as unknown as string,
    p_discount_total: input.billDiscount,
    p_idempotency_key: input.idempotencyKey,
    p_lines: input.lines.map((l) => ({
      variant_id: l.variantId,
      qty: l.qty,
      unit_price: l.unitPrice,
      line_discount: l.lineDiscount,
    })),
    p_payments: input.payments.map((p) => ({
      method: p.method,
      amount: p.amount,
      reference: p.reference ?? null,
    })),
    p_approved_by: approvedByUserId as string,
    p_counter_staff_name: input.counterStaffName?.trim() || undefined,
  });

  if (error) return { error: `Could not complete sale: ${error.message}` };
  return { success: true, saleId: sale.id, receiptNo: sale.receipt_no };
}

export async function completeExchangeSalePos(input: {
  sessionId: string;
  returnId: string;
  lines: CartLineInput[];
  payments: PaymentInput[];
  billDiscount: number;
  idempotencyKey: string;
  pin?: string;
  counterStaffName?: string;
}) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  const member = await getCurrentMember();
  if (
    !member ||
    (member.role !== "owner" && member.role !== "manager" && member.role !== "cashier")
  ) {
    return { error: "You are not allowed to sell." };
  }

  if (input.lines.length === 0) return { error: "Cart is empty." };

  const supabase = await createClient();
  const { data: location } = await supabase
    .from("locations")
    .select("id")
    .eq("store_id", storeId)
    .eq("is_default", true)
    .maybeSingle();
  if (!location) return { error: "No default location found." };

  const { data: store } = await supabase
    .from("stores")
    .select("cashier_max_discount_pct")
    .eq("id", storeId)
    .maybeSingle();

  const subtotal = input.lines.reduce(
    (sum, l) => sum + l.qty * l.unitPrice - l.lineDiscount,
    0,
  );
  const totalDiscount =
    input.lines.reduce((sum, l) => sum + l.lineDiscount, 0) + input.billDiscount;
  const discountPct = subtotal > 0 ? (totalDiscount / (subtotal + totalDiscount)) * 100 : 0;
  const oversold = input.lines.some((l) => l.qty > l.onHandAtAdd);

  const needsPin =
    member.role === "cashier" &&
    (discountPct > (store?.cashier_max_discount_pct ?? 0) || oversold);

  let approvedByUserId: string | null = null;
  if (needsPin) {
    if (!input.pin) {
      return {
        error: oversold
          ? "Not enough stock — a manager PIN is required."
          : "Discount above your limit — a manager PIN is required.",
      };
    }
    const { data: pinResult, error: pinErr } = await supabase
      .rpc("check_manager_pin", { p_store_id: storeId, p_pin: input.pin })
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

  const { data: sale, error } = await supabase.rpc("complete_exchange_sale", {
    p_store_id: storeId,
    p_return_id: input.returnId,
    p_location_id: location.id,
    p_session_id: input.sessionId,
    p_cashier_id: user!.id,
    p_discount_total: input.billDiscount,
    p_idempotency_key: input.idempotencyKey,
    p_lines: input.lines.map((l) => ({
      variant_id: l.variantId,
      qty: l.qty,
      unit_price: l.unitPrice,
      line_discount: l.lineDiscount,
    })),
    p_payments: input.payments.map((p) => ({
      method: p.method,
      amount: p.amount,
      reference: p.reference ?? null,
    })),
    p_approved_by: approvedByUserId as string,
    p_counter_staff_name: input.counterStaffName?.trim() || undefined,
  });

  if (error) return { error: `Could not complete exchange: ${error.message}` };
  return { success: true, saleId: sale.id, receiptNo: sale.receipt_no };
}

export async function holdBill(label: string, cart: unknown) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.from("held_bills").insert({
    store_id: storeId,
    created_by: user!.id,
    label: label || null,
    cart_json: cart as never,
  });

  if (error) return { error: "Could not hold bill." };
  return { success: true };
}

export async function discardHeldBill(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("held_bills").delete().eq("id", id);
  if (error) return { error: "Could not discard held bill." };
  return { success: true };
}
