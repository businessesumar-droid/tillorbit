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
import { karachiDayRangeUtc, karachiDateString } from "@/lib/karachi-time";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { StatCardValue, type StatValue } from "@/components/stat-card-value";

type StatCard = {
  label: string;
  value: StatValue;
  note?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "default" | "warning" | "danger";
};

export default async function Home() {
  // Independent lookups (no data dependency between them) — fetched
  // together instead of one-by-one, since each round trip to Supabase
  // adds real latency to the page everyone lands on after every login.
  const [member, storeId] = await Promise.all([getCurrentMember(), getCurrentStoreId()]);

  let todaysSalesValue: StatValue = { kind: "text", text: "—" };
  let todaysOrdersValue: StatValue = { kind: "text", text: "—" };
  let cashInDrawerValue: StatValue = { kind: "text", text: "—" };
  let lowStockValue: StatValue = { kind: "text", text: "—" };
  let lowStockIsWarning = false;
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

    // None of these seven queries depend on each other's results, so
    // they all go out at once instead of waiting in a line.
    const [
      { data: todaysSales },
      { data: todaysOrders },
      {
        data: { user },
      },
      { data: store },
      { data: variants },
      { count: syncCount },
      { count: stockProblemCount },
    ] = await Promise.all([
      supabase
        .from("sales")
        .select("total")
        .eq("store_id", storeId)
        .gte("created_at", fromUtc)
        .lt("created_at", toExclusiveUtc),
      supabase
        .from("online_orders")
        .select("total")
        .eq("store_id", storeId)
        .gte("created_at", fromUtc)
        .lt("created_at", toExclusiveUtc),
      supabase.auth.getUser(),
      supabase.from("stores").select("low_stock_threshold").eq("id", storeId).maybeSingle(),
      supabase
        .from("variants")
        .select("id, stock_levels(on_hand)")
        .eq("store_id", storeId)
        .eq("status", "active"),
      supabase
        .from("sync_problems")
        .select("id", { count: "exact", head: true })
        .eq("store_id", storeId)
        .is("resolved_at", null),
      supabase
        .from("online_orders")
        .select("id", { count: "exact", head: true })
        .eq("store_id", storeId)
        .eq("stock_problem", true)
        .not("status", "in", "(delivered,cancelled,return_received)"),
    ]);

    const salesTotal = (todaysSales ?? []).reduce((sum, s) => sum + s.total, 0);
    todaysSalesValue = { kind: "money-count", amount: salesTotal, count: todaysSales?.length ?? 0 };

    const ordersTotal = (todaysOrders ?? []).reduce((sum, o) => sum + o.total, 0);
    todaysOrdersValue = {
      kind: "money-count",
      amount: ordersTotal,
      count: todaysOrders?.length ?? 0,
    };

    const threshold = store?.low_stock_threshold ?? 2;
    const lowStockCount = (variants ?? []).filter(
      (v) => (v.stock_levels?.[0]?.on_hand ?? 0) <= threshold,
    ).length;
    lowStockValue = { kind: "count", count: lowStockCount };
    lowStockIsWarning = lowStockCount > 0;
    syncProblemsCount = syncCount ?? 0;
    stockProblemOrders = stockProblemCount ?? 0;

    // The open register session depends on knowing who's signed in
    // first, and the cash movements depend on knowing the session —
    // this short dependent chain can't be parallelized further.
    const { data: session } = await supabase
      .from("register_sessions")
      .select("id, opening_cash")
      .eq("store_id", storeId)
      .eq("opened_by", user!.id)
      .eq("status", "open")
      .maybeSingle();

    if (session) {
      const [{ data: cashSalesRows }, { data: movements }] = await Promise.all([
        supabase
          .from("sale_payments")
          .select("amount, sales!inner(session_id)")
          .eq("method", "cash")
          .eq("sales.session_id", session.id),
        supabase.from("cash_movements").select("type, amount").eq("session_id", session.id),
      ]);
      const cashSales = (cashSalesRows ?? []).reduce((sum, r) => sum + r.amount, 0);
      const cashIn = (movements ?? [])
        .filter((m) => m.type === "in")
        .reduce((sum, m) => sum + m.amount, 0);
      const cashOut = (movements ?? [])
        .filter((m) => m.type === "out")
        .reduce((sum, m) => sum + m.amount, 0);

      cashInDrawerValue = { kind: "money", amount: session.opening_cash + cashSales + cashIn - cashOut };
    } else {
      cashInDrawerValue = { kind: "text", text: "No open session" };
    }
  }

  const cards: StatCard[] = [
    { label: "Today's shop sales", value: todaysSalesValue, icon: Receipt },
    { label: "Today's online orders", value: todaysOrdersValue, icon: ShoppingBag },
    { label: "Cash in drawer", value: cashInDrawerValue, icon: Wallet },
    {
      label: "Low stock items",
      value: lowStockValue,
      icon: BoxesIcon,
      tone: lowStockIsWarning ? "warning" : "default",
    },
    {
      label: "Sync problems",
      value: { kind: "count", count: syncProblemsCount },
      icon: AlertTriangle,
      tone: syncProblemsCount > 0 ? "danger" : "default",
    },
    {
      label: "Orders with stock problem",
      value: { kind: "count", count: stockProblemOrders },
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
              "flex flex-row items-start justify-between gap-4 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
              card.tone === "danger" && "border-destructive/30 bg-destructive/5",
              card.tone === "warning" && "border-amber-300/60 bg-amber-50",
            )}
          >
            <div>
              <p className="text-xs font-medium text-muted-foreground">{card.label}</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight">
                <StatCardValue value={card.value} />
              </p>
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
