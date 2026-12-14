import {
  BarChart3,
  Boxes,
  DatabaseBackup,
  Home,
  Package,
  PackagePlus,
  Receipt,
  ScrollText,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Store,
  TriangleAlert,
  Truck,
  Undo2,
  Users,
  Wallet,
} from "lucide-react";
import { Card } from "@/components/ui/card";

type HelpItem = {
  icon: React.ComponentType<{ className?: string }>;
  name: string;
  who: string;
  what: string;
  why: string;
};

type HelpSection = { label: string; items: HelpItem[] };

const SECTIONS: HelpSection[] = [
  {
    label: "Overview",
    items: [
      {
        icon: Home,
        name: "Home",
        who: "Everyone",
        what: "A quick look at today's numbers: shop sales, online orders, cash in the drawer, low stock, and anything that needs attention.",
        why: "Open this first every day. If a number looks wrong (for example, a sync problem or a stock problem), you know to check it right away instead of finding out later.",
      },
    ],
  },
  {
    label: "Sell",
    items: [
      {
        icon: ShoppingCart,
        name: "New sale",
        who: "Owner, manager, cashier",
        what: "The till. Scan or search an item to add it to the basket, change the quantity, add a discount, take payment, and print a receipt.",
        why: "This is where every shop sale happens. The scan box is always ready — just scan the next item, you don't need to click anything first.",
      },
      {
        icon: Wallet,
        name: "Register",
        who: "Owner, manager, cashier",
        what: "Open the till with a starting cash amount before selling. During the day, record cash you put in or take out. At the end of the day, count the cash and close the till.",
        why: "You cannot make a sale without an open register. Closing it shows you if the cash in the drawer matches what the system expects — if not, you find out the same day.",
      },
      {
        icon: Receipt,
        name: "Sales history",
        who: "Owner, manager, cashier",
        what: "A list of every sale made in the shop. Click one to see its details or print the receipt again.",
        why: "Useful when a customer asks about an old receipt, or when you want to check what a particular cashier sold.",
      },
      {
        icon: Undo2,
        name: "Returns",
        who: "Owner, manager, cashier",
        what: "Find a sale by its receipt number to refund money or exchange the item for a different one.",
        why: "Keeps returns linked to the real sale, so stock and money numbers always stay correct — you cannot refund more than was paid, or return more than was sold.",
      },
    ],
  },
  {
    label: "Catalog & stock",
    items: [
      {
        icon: Package,
        name: "Products",
        who: "Everyone (view) · Owner, manager (edit)",
        what: "The list of every shoe you sell, with its colors, sizes, and price. Add a new product here before it can be sold or stocked.",
        why: "Every variant (one color + one size) gets its own SKU and barcode automatically — no two items ever share a code by mistake.",
      },
      {
        icon: Boxes,
        name: "Stock",
        who: "Everyone",
        what: "How many of each item you have right now, and what your stock is worth. Click an item to see its full history of every change.",
        why: "Stock numbers here are always correct because they only ever change through one safe system function — nobody can accidentally edit a number directly.",
      },
      {
        icon: PackagePlus,
        name: "Stock in",
        who: "Owner, manager, warehouse",
        what: "Use this when new stock arrives. Scan each item to add it to your count, then print labels for it.",
        why: "Makes sure new stock is counted correctly and labelled with a scannable barcode before it goes on the shelf.",
      },
      {
        icon: SlidersHorizontal,
        name: "Stock adjust",
        who: "Owner, manager, warehouse (needs manager PIN)",
        what: "Fix a wrong stock count — for a damaged item, a lost item, or a counting mistake. Every change needs a reason.",
        why: "A warehouse worker needs a manager's PIN to make this change, so stock can never be quietly changed without someone senior knowing.",
      },
    ],
  },
  {
    label: "Online",
    items: [
      {
        icon: ShoppingBag,
        name: "Online orders",
        who: "Owner, manager, order agent",
        what: "Orders placed on the website. Tabs show orders by status (to confirm, confirmed, with courier, delivered, and so on). Open one to see the customer, items, and change its status.",
        why: "The system automatically flags possible duplicate or fake orders, so you check the risky ones first instead of missing them.",
      },
      {
        icon: Users,
        name: "Customers",
        who: "Owner, manager, order agent",
        what: "Everyone who has ordered online or given a phone number at the till, with their order history.",
        why: "You can blacklist a customer who causes problems (for example, refuses deliveries often) — new orders from them get flagged automatically.",
      },
      {
        icon: TriangleAlert,
        name: "Sync problems",
        who: "Owner, manager",
        what: "Shows when TillOrbit's stock number does not match Shopify's, or when a website order has an item TillOrbit doesn't recognize.",
        why: "Keeps your website from showing wrong stock to customers. Fix the problem here and the numbers match again.",
      },
    ],
  },
  {
    label: "Insights",
    items: [
      {
        icon: BarChart3,
        name: "Reports",
        who: "Owner, manager",
        what: "Sales totals, profit, best-selling items, and low stock, for any date range you choose. Every report can be downloaded as a CSV file.",
        why: "Helps you see how the shop is really doing, not just guess — and the CSV file can be opened in Excel for more detail.",
      },
      {
        icon: ScrollText,
        name: "Audit log",
        who: "Owner, manager",
        what: "A record of important changes: price changes, user role changes, stock adjustments, and more.",
        why: "Nothing can ever be deleted or edited here, so you always have an honest record of who did what, and when.",
      },
    ],
  },
  {
    label: "Settings",
    items: [
      {
        icon: Users,
        name: "Settings — Users",
        who: "Owner",
        what: "Add staff, give each one a role, and set a manager PIN (used to approve things like big discounts or stock fixes).",
        why: "Each role only sees and can do what makes sense for their job — a cashier cannot change prices, for example.",
      },
      {
        icon: Store,
        name: "Settings — Shopify",
        who: "Owner",
        what: "Connect your Shopify website. Once connected, stock stays in sync both ways and new website orders flow in automatically.",
        why: "You only ever manage stock in one place (TillOrbit) — the website always shows the correct, live number.",
      },
      {
        icon: DatabaseBackup,
        name: "Settings — Backup",
        who: "Owner",
        what: "Download a full safety copy of your shop's data any time. TillOrbit also saves one automatically every night.",
        why: "If anything ever goes wrong, your data is never lost.",
      },
      {
        icon: Truck,
        name: "Settings — PostEx",
        who: "Owner",
        what: "Connect to the PostEx courier so deliveries can be booked for online orders, with tracking.",
        why: "Lets you book and track deliveries without leaving TillOrbit.",
      },
    ],
  },
  {
    label: "BBP",
    items: [
      {
        icon: ShieldCheck,
        name: "BBP Admin",
        who: "Backend Billion Pakistan staff only",
        what: "Create and manage every store using TillOrbit, across all businesses.",
        why: "Lets BBP set up a new customer's store and help with support, without affecting other stores' data.",
      },
    ],
  },
];

export default function HelpPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Help & training guide</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          What every tab is for, what it does, and why it helps — use this page to train new staff,
          or as a reminder for yourself.
        </p>
      </div>

      {SECTIONS.map((section) => (
        <div key={section.label} className="space-y-3">
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {section.label}
          </h2>
          <div className="space-y-3">
            {section.items.map((item) => (
              <Card key={item.name} className="p-4">
                <div className="flex items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <item.icon className="size-4.5" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h3 className="font-semibold">{item.name}</h3>
                      <span className="text-xs text-muted-foreground">Who can use it: {item.who}</span>
                    </div>
                    <p className="text-sm">
                      <span className="font-medium">What it does: </span>
                      {item.what}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">Why it helps: </span>
                      {item.why}
                    </p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      ))}
    </main>
  );
}
