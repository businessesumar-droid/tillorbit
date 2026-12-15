import {
  BarChart3,
  Boxes,
  Building2,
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
  UserRound,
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
  example: string;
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
        example:
          "Example: It is 9am. You open Home and see 'Today's shop sales: Rs 0', 'Sync problems: 1'. You know the shop just opened (so Rs 0 is normal) and one thing needs checking, so you click that card to see what it is.",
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
        example:
          "Example: If more than one person uses this till, tap 'Lock' when you leave the counter. The screen goes dark and asks for a PIN. When the next cashier comes, they type their own PIN — the software recognizes them by name and keeps using the till under their name, on receipts and in reports, without anyone needing to log out and back in. Then: a customer brings a pair of size 9 black shoes to the counter. You scan the barcode on the box. The shoe appears in the basket at Rs 4,500. The customer pays Rs 5,000 cash. You type 5000, the screen shows 'Change: Rs 500'. You tap 'Complete sale' and print the receipt. Stock for that shoe goes down by 1 automatically.",
      },
      {
        icon: Wallet,
        name: "Register",
        who: "Owner, manager, cashier",
        what: "Open the till with a starting cash amount before selling. During the day, record cash you put in or take out. At the end of the day, count the cash and close the till.",
        why: "You cannot make a sale without an open register. Closing it shows you if the cash in the drawer matches what the system expects — if not, you find out the same day.",
        example:
          "Example: You start your shift. You count Rs 5,000 in the drawer and type that in as 'Opening cash', then tap 'Open register'. Now you can sell. At closing time, you count the drawer again — say it is Rs 32,500 — and type that in. The system tells you if that matches what it expected from the day's sales.",
      },
      {
        icon: Receipt,
        name: "Sales history",
        who: "Owner, manager, cashier",
        what: "A list of every sale made in the shop. Click one to see its details or print the receipt again.",
        why: "Useful when a customer asks about an old receipt, or when you want to check what a particular cashier sold.",
        example:
          "Example: A customer comes back three days later and says they lost their receipt but want a return. You open Sales history, search by date or amount, find their sale, and print a copy of the receipt for them.",
      },
      {
        icon: Undo2,
        name: "Returns",
        who: "Owner, manager, cashier",
        what: "Find a sale by its receipt number to refund money or exchange the item for a different one.",
        why: "Keeps returns linked to the real sale, so stock and money numbers always stay correct — you cannot refund more than was paid, or return more than was sold.",
        example:
          "Example: A customer wants to exchange a size 9 shoe for a size 10 of the same style. You open Returns, find their receipt number, select the size 9 item to return, then start a new sale for the size 10. The system puts the size 9 back into stock and takes the size 10 out.",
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
        example:
          "Example: You get a new style of running shoe in 3 colors and 5 sizes. You add it once as 'Product' here, name it (no brand names — just a plain name like 'Running shoe'), then add its colors and sizes. The system creates 15 separate codes (3 colors × 5 sizes), one for each exact shoe. On any product's page, you can also tap 'Pin to quick-add grid' for your best sellers — pinned products always show first in the till's tap-to-add picture grid, even if you sell a lot of different shoes. If you sell cloth instead of shoes, pick 'Sells by: Meter' when you create the product — one barcode per bolt, priced per meter. When that barcode is scanned at the till, it asks how many meters the customer wants and works out the price automatically.",
      },
      {
        icon: Boxes,
        name: "Stock",
        who: "Everyone",
        what: "How many of each item you have right now, and what your stock is worth. Click an item to see its full history of every change.",
        why: "Stock numbers here are always correct because they only ever change through one safe system function — nobody can accidentally edit a number directly.",
        example:
          "Example: You want to know how many size 9 black running shoes are left. You open Stock, search 'Running shoe', and see 'Size 9, Black: 4 left'. Click it to see every sale and stock-in that changed that number over time.",
      },
      {
        icon: PackagePlus,
        name: "Stock in",
        who: "Owner, manager, warehouse",
        what: "Use this when new stock arrives. Scan each item to add it to your count, then print labels for it.",
        why: "Makes sure new stock is counted correctly and labelled with a scannable barcode before it goes on the shelf.",
        example:
          "Example: A box of 20 new shoes arrives from the supplier — a style you already sell. You open Stock in, search the product, type how many of each color/size you received, and tap 'Save and print labels'. If it's a brand new style you've never sold before (no product, no barcode, nothing yet), tap 'Can't find it? Create a new product' under the search box instead — type the name, pick its colors and sizes, and the system creates a SKU and barcode for every combination automatically. Save it, and tap 'Stock in now' on the product page — you're sent straight back to Stock in with those new items already added, ready to type quantities and print labels, all in one trip.",
      },
      {
        icon: SlidersHorizontal,
        name: "Stock adjust",
        who: "Owner, manager, warehouse (needs manager PIN)",
        what: "Fix a wrong stock count — for a damaged item, a lost item, or a counting mistake. Every change needs a reason.",
        why: "A warehouse worker needs a manager's PIN to make this change, so stock can never be quietly changed without someone senior knowing.",
        example:
          "Example: A shoe got damaged in the stockroom and can't be sold. A warehouse worker opens Stock adjust, picks that exact shoe, types '-1', writes the reason 'Damaged', and asks a manager for their PIN to confirm. The stock count drops by 1 and the reason is saved forever.",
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
        example:
          "Example: A customer orders a shoe on the website. It shows up in 'To confirm'. You open it, call the customer to confirm their address, then tap 'Confirm order'. It moves to 'Confirmed', ready to be handed to the courier.",
      },
      {
        icon: Users,
        name: "Customers",
        who: "Owner, manager, order agent",
        what: "Everyone who has ordered online or given a phone number at the till, with their order history.",
        why: "You can blacklist a customer who causes problems (for example, refuses deliveries often) — new orders from them get flagged automatically.",
        example:
          "Example: A customer has refused delivery 3 times. You open their profile in Customers and tap 'Blacklist'. Next time they order, the order agent sees a warning on it.",
      },
      {
        icon: TriangleAlert,
        name: "Sync problems",
        who: "Owner, manager",
        what: "Shows when TillOrbit's stock number does not match Shopify's, or when a website order has an item TillOrbit doesn't recognize.",
        why: "Keeps your website from showing wrong stock to customers. Fix the problem here and the numbers match again.",
        example:
          "Example: Someone sold the last pair of a shoe in the shop, but the website still shows it in stock for a few seconds before syncing. If the sync fails, it shows up here as a problem. You open it, tap 'Retry sync', and the website number updates to match TillOrbit.",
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
        example:
          "Example: You want to know your best month. You open Reports, pick last month's date range, and see total sales, total profit, and the top 5 best-selling shoes. You tap 'Download CSV' to open the same numbers in Excel.",
      },
      {
        icon: ScrollText,
        name: "Audit log",
        who: "Owner, manager",
        what: "A record of important changes: price changes, user role changes, stock adjustments, and more.",
        why: "Nothing can ever be deleted or edited here, so you always have an honest record of who did what, and when.",
        example:
          "Example: You notice a shoe's price changed and you don't remember doing it. You open Audit log, search that product, and see 'Manager Ali changed price from Rs 4,000 to Rs 4,500 on 10 Dec'. Now you know who and when.",
      },
    ],
  },
  {
    label: "Settings",
    items: [
      {
        icon: UserRound,
        name: "My account",
        who: "Everyone",
        what: "Your own name, phone, profile photo, email, and password — separate from the store's business details.",
        why: "Everyone's login is personal, so everyone can keep their own name, photo, and password up to date without needing the owner to do it for them.",
        example:
          "Example: You want a photo next to your name and to change your password. You open My account, tap 'Upload photo' and pick a picture, then scroll to Password, type your current password and a new one, and tap 'Change password'. Changing your email sends a confirmation link to the new address first, so nobody can lock you out by mistake.",
      },
      {
        icon: Building2,
        name: "Settings — Business",
        who: "Owner",
        what: "Your store's name, address, physical location (a Google Maps link), phone, NTN, and receipt footer.",
        why: "These details show on every printed receipt, so customers always see the right shop name and address.",
        example:
          "Example: You moved to a bigger shop. You open Settings — Business, update the address, open your new location in Google Maps, tap Share, and paste that link into 'Physical location'. Every receipt from now on shows the new address. If your warehouse almost always receives the same thing, pick it as the 'Default product for Stock In' here too — Stock In will have it ready without searching every time.",
      },
      {
        icon: Users,
        name: "Settings — Users",
        who: "Owner",
        what: "Add staff, give each one a role, and set each person's own PIN — used both for manager approvals (big discounts, stock fixes) and for identifying who's using a shared till.",
        why: "Each role only sees and can do what makes sense for their job — a cashier cannot change prices, for example. And since every PIN belongs to one real person, the till always knows exactly who served a sale.",
        example:
          "Example: You hire a new cashier, Sara. You open Settings — Users, tap 'Invite', type her email, pick the role 'Cashier', and set her PIN. Sara signs up with that email and can now use the till, but not change prices or settings. When she's on a shared till, she taps 'Lock' and types her PIN to pick up where another cashier left off — the receipt shows her name, not theirs.",
      },
      {
        icon: Store,
        name: "Settings — Shopify",
        who: "Owner",
        what: "Connect your Shopify website. Once connected, stock stays in sync both ways and new website orders flow in automatically.",
        why: "You only ever manage stock in one place (TillOrbit) — the website always shows the correct, live number.",
        example:
          "Example: You connect your Shopify store once here. After that, when a shoe sells in the shop, the website automatically shows one less in stock — you never have to update the website by hand.",
      },
      {
        icon: DatabaseBackup,
        name: "Settings — Backup",
        who: "Owner",
        what: "Download a full safety copy of your shop's data any time. TillOrbit also saves one automatically every night.",
        why: "If anything ever goes wrong, your data is never lost.",
        example:
          "Example: Before trying something new, you tap 'Download backup now'. A file saves to your computer with all of today's data, just in case.",
      },
      {
        icon: Truck,
        name: "Settings — PostEx",
        who: "Owner",
        what: "Connect to the PostEx courier so deliveries can be booked for online orders, with tracking.",
        why: "Lets you book and track deliveries without leaving TillOrbit.",
        example:
          "Example: You connect your PostEx account once here. After that, when you confirm an online order, you can book its delivery and see its tracking number right there in Online orders.",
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
        example:
          "Example: A new shop wants to use TillOrbit. A BBP staff member opens BBP Admin, types the shop's name and the owner's email, and taps 'Create store'. The owner gets an invite email and can start setting up their own shop — completely separate from Bounzar's data.",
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
          or as a reminder for yourself. Every item below has a real example, so you can see exactly
          how it works, not just what it&apos;s called.
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Tip: tap the <span className="font-medium">Search</span> box at the top of the sidebar
          (or press <kbd className="rounded border px-1 py-0.5">⌘K</kbd>) to jump straight to any
          page. Press <kbd className="rounded border px-1 py-0.5">?</kbd> anywhere to see all
          keyboard shortcuts.
        </p>
      </div>

      <Card className="space-y-3 border-primary/30 bg-primary/5 p-5">
        <h2 className="font-semibold">A new cashier&apos;s very first day — step by step</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          <li>
            Open <span className="font-medium">Register</span> and tap &quot;Open register&quot;.
            Count the cash in the drawer and type that number in as the opening amount.
          </li>
          <li>
            Open <span className="font-medium">New sale</span>. When a customer brings an item, scan
            its barcode — it appears in the basket with its price.
          </li>
          <li>
            Tap the payment method (cash or card), type the amount the customer gives you, and tap
            &quot;Complete sale&quot;. Print the receipt and hand it over.
          </li>
          <li>
            Repeat step 2–3 for every customer during the day. Stock goes down by itself — you never
            touch a stock number by hand.
          </li>
          <li>
            At the end of the shift, go back to <span className="font-medium">Register</span>, count
            the drawer again, type that number in, and tap &quot;Close register&quot;.
          </li>
        </ol>
        <p className="text-sm text-muted-foreground">
          That&apos;s the whole daily job for a cashier. Everything else on this page is for other
          roles (manager, warehouse, owner) or for things that don&apos;t happen every day.
        </p>
      </Card>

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
                    <p className="rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">
                      {item.example}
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
