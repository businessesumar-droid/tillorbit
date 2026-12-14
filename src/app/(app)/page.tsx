import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BoxesIcon,
  PackagePlus,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/current-member";
import { getCurrentStoreId } from "@/lib/current-store";
import { formatPKR } from "@/lib/format-pkr";
import { karachiDayRangeUtc, karachiDateString } from "@/lib/karachi-time";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type StatCard = {
  label: string;
  value: string;
  note?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "default" | "warning" | "danger";
};

export default async function Home() {
  const member = await getCurrentMember();
  const storeId = await getCurrentStoreId();

  let todaysSalesLabel = "—";
  let todaysOrdersLabel = "—";
  let cashInDrawer = "—";
  let lowStockCount = "—";
  let syncProblemsCount = 0;
  let stockProblemOrders = 0;

  const today = karachiDateString();
  const todayFormatted = new Date(`${today}T00:00:00`).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  if (storeId) {
    const supabase = await createClient();
    const { fromUtc, toExclusiveUtc } = karachiDayRangeUtc(today, today);

    const { data: todaysSales } = await supabase
      .from("sales")
      .select("total")
      .eq("store_id", storeId)
      .gte("created_at", fromUtc)
      .lt("created_at", toExclusiveUtc);
    const salesTotal = (todaysSales ?? []).reduce((sum, s) => sum + s.total, 0);
    todaysSalesLabel = `${formatPKR(salesTotal)} (${todaysSales?.length ?? 0})`;

    const { data: todaysOrders } = await supabase
      .from("online_orders")
      .select("total")
      .eq("store_id", storeId)
      .gte("created_at", fromUtc)
      .lt("created_at", toExclusiveUtc);
    const ordersTotal = (todaysOrders ?? []).reduce((sum, o) => sum + o.total, 0);
    todaysOrdersLabel = `${formatPKR(ordersTotal)} (${todaysOrders?.length ?? 0})`;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { data: session } = await supabase
      .from("register_sessions")
      .select("id, opening_cash")
      .eq("store_id", storeId)
      .eq("opened_by", user!.id)
      .eq("status", "open")
      .maybeSingle();

    if (session) {
      const { data: cashSalesRows } = await supabase
        .from("sale_payments")
        .select("amount, sales!inner(session_id)")
        .eq("method", "cash")
        .eq("sales.session_id", session.id);
      const cashSales = (cashSalesRows ?? []).reduce((sum, r) => sum + r.amount, 0);

      const { data: movements } = await supabase
        .from("cash_movements")
        .select("type, amount")
        .eq("session_id", session.id);
      const cashIn = (movements ?? [])
        .filter((m) => m.type === "in")
        .reduce((sum, m) => sum + m.amount, 0);
      const cashOut = (movements ?? [])
        .filter((m) => m.type === "out")
        .reduce((sum, m) => sum + m.amount, 0);

      cashInDrawer = formatPKR(session.opening_cash + cashSales + cashIn - cashOut);
    } else {
      cashInDrawer = "No open session";
    }

    const { data: store } = await supabase
      .from("stores")
      .select("low_stock_threshold")
      .eq("id", storeId)
      .maybeSingle();
    const threshold = store?.low_stock_threshold ?? 2;

    const { data: variants } = await supabase
      .from("variants")
      .select("id, stock_levels(on_hand)")
      .eq("store_id", storeId)
      .eq("status", "active");
    lowStockCount = String(
      (variants ?? []).filter((v) => (v.stock_levels?.[0]?.on_hand ?? 0) <= threshold).length,
    );

    const { count: syncCount } = await supabase
      .from("sync_problems")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId)
      .is("resolved_at", null);
    syncProblemsCount = syncCount ?? 0;

    const { count: stockProblemCount } = await supabase
      .from("online_orders")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("stock_problem", true)
      .not("status", "in", "(delivered,cancelled,return_received)");
    stockProblemOrders = stockProblemCount ?? 0;
  }

  const cards: StatCard[] = [
    { label: "Today's shop sales", value: todaysSalesLabel, icon: Receipt },
    { label: "Today's online orders", value: todaysOrdersLabel, icon: ShoppingBag },
    { label: "Cash in drawer", value: cashInDrawer, icon: Wallet },
    { label: "Low stock items", value: lowStockCount, icon: BoxesIcon, tone: lowStockCount !== "0" && lowStockCount !== "—" ? "warning" : "default" },
    {
      label: "Sync problems",
      value: String(syncProblemsCount),
      icon: AlertTriangle,
      tone: syncProblemsCount > 0 ? "danger" : "default",
    },
    {
      label: "Orders with stock problem",
      value: String(stockProblemOrders),
      icon: AlertTriangle,
      tone: stockProblemOrders > 0 ? "danger" : "default",
    },
  ];

  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{member?.storeName ?? "Home"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {todayFormatted} — a quick look at today&apos;s sales, cash, and anything that needs your
          attention.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Card
            key={card.label}
            className={cn(
              "flex flex-row items-start justify-between gap-4 p-5",
              card.tone === "danger" && "border-destructive/30 bg-destructive/5",
              card.tone === "warning" && "border-amber-300/60 bg-amber-50",
            )}
          >
            <div>
              <p className="text-xs font-medium text-muted-foreground">{card.label}</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight">{card.value}</p>
              {card.note && <p className="mt-1 text-xs text-muted-foreground">{card.note}</p>}
            </div>
            <div
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary",
                card.tone === "danger" && "bg-destructive/10 text-destructive",
                card.tone === "warning" && "bg-amber-100 text-amber-700",
              )}
            >
              <card.icon className="size-4.5" />
            </div>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href="/pos" className={cn(buttonVariants({ size: "lg" }), "gap-2")}>
          <ShoppingCart />
          New sale
        </Link>
        <Link href="/stock-in" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "gap-2")}>
          <PackagePlus />
          Stock in
        </Link>
        <Link href="/orders" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "gap-2")}>
          <ShoppingBag />
          Online orders
          <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </main>
  );
}
