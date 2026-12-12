"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { getCurrentMember } from "@/lib/current-member";

type ReturnLineInput = {
  saleLineId: string;
  variantId: string;
  qty: number;
  condition: "resellable" | "damaged";
  refundAmount: number;
};

type ReturnPaymentInput = { method: string; amount: number };

async function resolvePinApproval(
  supabase: Awaited<ReturnType<typeof createClient>>,
  storeId: string,
  pin: string,
) {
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
  return { approvedByUserId: approverMember?.user_id ?? null };
}

export async function submitRefund(input: {
  sessionId: string;
  saleId: string;
  reason: string;
  lines: ReturnLineInput[];
  payments: ReturnPaymentInput[];
  pin?: string;
}) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  const member = await getCurrentMember();
  if (
    !member ||
    (member.role !== "owner" && member.role !== "manager" && member.role !== "cashier")
  ) {
    return { error: "You are not allowed to process returns." };
  }

  const supabase = await createClient();
  const { data: location } = await supabase
    .from("locations")
    .select("id")
    .eq("store_id", storeId)
    .eq("is_default", true)
    .maybeSingle();
  if (!location) return { error: "No default location found." };

  let approvedByUserId: string | null = null;
  // Cashiers always need a manager PIN for returns (SPEC §2.2: inside
  // window 🔑, outside window 🔑 — owner/manager never need one).
  if (member.role === "cashier") {
    if (!input.pin) return { error: "A manager PIN is required." };
    const result = await resolvePinApproval(supabase, storeId, input.pin);
    if (result.error) return { error: result.error };
    approvedByUserId = result.approvedByUserId ?? null;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: ret, error } = await supabase.rpc("complete_return", {
    p_store_id: storeId,
    p_original_sale_id: input.saleId,
    p_session_id: input.sessionId,
    p_location_id: location.id,
    p_reason: input.reason,
    p_lines: input.lines.map((l) => ({
      sale_line_id: l.saleLineId,
      variant_id: l.variantId,
      qty: l.qty,
      condition: l.condition,
      refund_amount: l.refundAmount,
    })),
    p_payments: input.payments,
    p_created_by: user!.id,
    p_approved_by: approvedByUserId as string,
  });

  if (error) return { error: `Could not process return: ${error.message}` };
  redirect(`/returns/slip/${ret.id}`);
}

export async function startExchange(input: {
  sessionId: string;
  saleId: string;
  reason: string;
  lines: ReturnLineInput[];
  pin?: string;
}) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  const member = await getCurrentMember();
  if (
    !member ||
    (member.role !== "owner" && member.role !== "manager" && member.role !== "cashier")
  ) {
    return { error: "You are not allowed to process returns." };
  }

  const supabase = await createClient();
  const { data: location } = await supabase
    .from("locations")
    .select("id")
    .eq("store_id", storeId)
    .eq("is_default", true)
    .maybeSingle();
  if (!location) return { error: "No default location found." };

  let approvedByUserId: string | null = null;
  if (member.role === "cashier") {
    if (!input.pin) return { error: "A manager PIN is required." };
    const result = await resolvePinApproval(supabase, storeId, input.pin);
    if (result.error) return { error: result.error };
    approvedByUserId = result.approvedByUserId ?? null;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // No payments yet — the credit is consumed by the exchange's new sale.
  const { data: ret, error } = await supabase.rpc("complete_return", {
    p_store_id: storeId,
    p_original_sale_id: input.saleId,
    p_session_id: input.sessionId,
    p_location_id: location.id,
    p_reason: input.reason,
    p_lines: input.lines.map((l) => ({
      sale_line_id: l.saleLineId,
      variant_id: l.variantId,
      qty: l.qty,
      condition: l.condition,
      refund_amount: l.refundAmount,
    })),
    p_payments: [],
    p_created_by: user!.id,
    p_approved_by: approvedByUserId as string,
  });

  if (error) return { error: `Could not start exchange: ${error.message}` };
  redirect(`/pos?exchangeReturnId=${ret.id}&credit=${ret.refund_total}`);
}
