"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { getCurrentMember } from "@/lib/current-member";

export async function openRegister(formData: FormData) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  const openingCash = Number(formData.get("openingCash") ?? 0);
  if (openingCash < 0) return { error: "Opening cash cannot be negative." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: location } = await supabase
    .from("locations")
    .select("id")
    .eq("store_id", storeId)
    .eq("is_default", true)
    .maybeSingle();
  if (!location) return { error: "No default location found." };

  const { error } = await supabase.from("register_sessions").insert({
    store_id: storeId,
    location_id: location.id,
    opened_by: user!.id,
    opening_cash: openingCash,
  });

  if (error) {
    if (error.message.includes("register_sessions_one_open_per_user")) {
      return { error: "You already have an open register session." };
    }
    return { error: "Could not open register." };
  }

  redirect("/register");
}

export async function cashMovement(formData: FormData) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  const member = await getCurrentMember();
  if (!member) return { error: "Not signed in." };

  const sessionId = String(formData.get("sessionId") ?? "");
  const type = String(formData.get("type") ?? "");
  const amount = Number(formData.get("amount") ?? 0);
  const reason = String(formData.get("reason") ?? "").trim();
  const pin = String(formData.get("pin") ?? "");

  if (type !== "in" && type !== "out") return { error: "Invalid type." };
  if (amount <= 0) return { error: "Amount must be greater than 0." };
  if (!reason) return { error: "Please enter a reason." };

  const supabase = await createClient();

  let approvedByUserId: string | null = null;
  if (member.role === "cashier") {
    if (!pin) return { error: "A manager PIN is required." };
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

  const { error } = await supabase.from("cash_movements").insert({
    store_id: storeId,
    session_id: sessionId,
    type,
    amount,
    reason,
    created_by: user!.id,
    approved_by: approvedByUserId,
  });

  if (error) return { error: "Could not record cash movement." };
  redirect("/register");
}

export async function closeRegister(formData: FormData) {
  const storeId = await getCurrentStoreId();
  if (!storeId) return { error: "No current store." };

  const sessionId = String(formData.get("sessionId") ?? "");
  const countedCash = Number(formData.get("countedCash") ?? 0);
  const note = String(formData.get("note") ?? "").trim() || null;

  const supabase = await createClient();
  const { data: session } = await supabase
    .from("register_sessions")
    .select("opening_cash")
    .eq("id", sessionId)
    .maybeSingle();
  if (!session) return { error: "Session not found." };

  const { data: cashSalesRows } = await supabase
    .from("sale_payments")
    .select("amount, sales!inner(session_id)")
    .eq("method", "cash")
    .eq("sales.session_id", sessionId);
  const cashSales = (cashSalesRows ?? []).reduce((sum, r) => sum + r.amount, 0);

  const { data: cashMovements } = await supabase
    .from("cash_movements")
    .select("type, amount")
    .eq("session_id", sessionId);
  const cashIn = (cashMovements ?? [])
    .filter((m) => m.type === "in")
    .reduce((sum, m) => sum + m.amount, 0);
  const cashOut = (cashMovements ?? [])
    .filter((m) => m.type === "out")
    .reduce((sum, m) => sum + m.amount, 0);

  // Returns/refunds don't exist until Level 5 — expected cash will
  // subtract cash refunds once the returns table exists.
  const expectedCash = session.opening_cash + cashSales + cashIn - cashOut;
  const difference = countedCash - expectedCash;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase
    .from("register_sessions")
    .update({
      status: "closed",
      closed_by: user!.id,
      closed_at: new Date().toISOString(),
      expected_cash: expectedCash,
      counted_cash: countedCash,
      difference,
      note,
    })
    .eq("id", sessionId);

  if (error) return { error: "Could not close register." };

  redirect(`/register/${sessionId}/report`);
}
