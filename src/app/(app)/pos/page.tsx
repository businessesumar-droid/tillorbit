import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStoreId } from "@/lib/current-store";
import { getCurrentMember } from "@/lib/current-member";
import { PosScreen } from "./pos-screen";

export default async function PosPage({
  searchParams,
}: {
  searchParams: Promise<{ exchangeReturnId?: string; credit?: string }>;
}) {
  const { exchangeReturnId, credit } = await searchParams;
  // storeId and member are independent lookups (member re-resolves the
  // store internally), so fetch them together.
  const [storeId, member] = await Promise.all([getCurrentStoreId(), getCurrentMember()]);
  if (!storeId) redirect("/select-store");

  if (!member || (member.role !== "owner" && member.role !== "manager" && member.role !== "cashier")) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10 text-center text-sm text-muted-foreground">
        You are not allowed to use the POS.
      </main>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: session } = await supabase
    .from("register_sessions")
    .select("id")
    .eq("store_id", storeId)
    .eq("opened_by", user!.id)
    .eq("status", "open")
    .maybeSingle();

  if (!session) {
    return (
      <main className="mx-auto max-w-sm space-y-4 px-4 py-10 text-center">
        <p className="text-sm text-muted-foreground">
          You need to open the register before selling.
        </p>
        <Link
          href="/register"
          className="inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
        >
          Open register
        </Link>
      </main>
    );
  }

  // None of these three depend on each other — only on storeId — so
  // fetch them together.
  const [{ data: store }, { data: variants }, { data: heldBills }] = await Promise.all([
    supabase.from("stores").select("cashier_max_discount_pct").eq("id", storeId).maybeSingle(),
    supabase
      .from("variants")
      .select(
        "id, sku, color, size, sale_price, product_id, products(name, image_url, is_pinned, unit_of_measure), variant_barcodes(code), stock_levels(on_hand)",
      )
      .eq("store_id", storeId)
      .eq("status", "active")
      .order("sku"),
    supabase
      .from("held_bills")
      .select("id, label, created_at, cart_json")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <PosScreen
      sessionId={session.id}
      cashierMaxDiscountPct={store?.cashier_max_discount_pct ?? 0}
      role={member.role}
      exchangeReturnId={exchangeReturnId ?? null}
      exchangeCredit={credit ? Number(credit) : 0}
      heldBills={
        (heldBills ?? []) as unknown as React.ComponentProps<typeof PosScreen>["heldBills"]
      }
      variants={(variants ?? []).map((v) => ({
        id: v.id,
        sku: v.sku,
        color: v.color,
        size: v.size,
        price: v.sale_price,
        productId: v.product_id,
        productName: v.products?.name ?? "",
        productImageUrl: v.products?.image_url ?? null,
        productIsPinned: v.products?.is_pinned ?? false,
        unitOfMeasure: v.products?.unit_of_measure ?? "piece",
        barcodes: v.variant_barcodes.map((b) => b.code),
        onHand: v.stock_levels?.[0]?.on_hand ?? 0,
      }))}
    />
  );
}
