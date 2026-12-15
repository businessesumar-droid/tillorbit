import Link from "next/link";
import {
  BarChart3,
  Boxes,
  CheckCircle2,
  Laptop,
  Lock,
  Monitor,
  Moon,
  PackagePlus,
  ShieldCheck,
  Smartphone,
  ShoppingCart,
  Store,
  Zap,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/logo";
import { LeadForm } from "./lead-form";

const FEATURES = [
  {
    icon: Boxes,
    title: "One stock, everywhere",
    body: "Your shop counter and your online store share the exact same stock number — a sale anywhere updates it everywhere, instantly.",
  },
  {
    icon: ShoppingCart,
    title: "A fast, modern till",
    body: "Scan or tap to sell. A visual picture-grid for your best sellers, split payments, discounts with manager approval, and instant printed receipts.",
  },
  {
    icon: PackagePlus,
    title: "Barcodes generated for you",
    body: "Describe a new item once — colors, sizes, cost, price — and the system creates a unique SKU and barcode for every variant automatically. Sells fabric by the meter too, one barcode per bolt.",
  },
  {
    icon: Store,
    title: "Built for many stores",
    body: "Run one shop or twenty. Every store's data stays separate and private, with one dashboard to see them all.",
  },
  {
    icon: BarChart3,
    title: "Real answers, not guesses",
    body: "Sales trends, best-sellers, profit, low stock — as real charts, not just numbers in a table — for any date range.",
  },
  {
    icon: ShieldCheck,
    title: "Staff permissions that make sense",
    body: "Give each person exactly the access their job needs. PIN-protected approvals for discounts and stock fixes, with a full audit trail.",
  },
  {
    icon: Zap,
    title: "Fast on purpose",
    body: "Pages load in parallel, not one-by-one. A shop full of staff on the till all day shouldn't feel like it's thinking.",
  },
  {
    icon: Moon,
    title: "Install it like an app",
    body: "Works on iPhone, Android, Mac, and Windows — install it from your browser in one tap. Updates itself automatically, forever.",
  },
];

export default function WelcomePage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Logo markClassName="size-7" wordmarkClassName="text-lg font-semibold" />
          <nav className="flex items-center gap-4">
            <Link href="/login" className="text-sm font-medium text-muted-foreground hover:text-foreground">
              Log in
            </Link>
            <a
              href="#get-started"
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
            >
              Get started
            </a>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden px-4 py-20 sm:px-6 sm:py-28">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,oklch(0.8_0.08_274/0.35),transparent)]"
          />
          <div className="relative mx-auto max-w-3xl text-center">
            <div className="animate-in zoom-in fade-in flex justify-center duration-700">
              <LogoMark className="size-16" />
            </div>
            <h1 className="animate-in fade-in slide-in-from-bottom-2 mt-6 text-4xl font-semibold tracking-tight duration-700 sm:text-5xl">
              One system for your shop, your stock, and your online orders
            </h1>
            <p className="animate-in fade-in slide-in-from-bottom-2 mx-auto mt-5 max-w-xl text-lg text-muted-foreground duration-700">
              TillOrbit runs your till, your warehouse, and your Shopify store from one place —
              built for retail businesses in Pakistan, by Backend Billion Pakistan.
            </p>
            <div className="animate-in fade-in slide-in-from-bottom-2 mt-8 flex flex-wrap justify-center gap-3 duration-700">
              <a
                href="#get-started"
                className="rounded-md bg-primary px-6 py-3 text-sm font-medium text-white hover:bg-primary/90"
              >
                Get started
              </a>
              <a
                href="#features"
                className="rounded-md border px-6 py-3 text-sm font-medium hover:bg-accent"
              >
                See what it does
              </a>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-semibold tracking-tight">
                Everything a growing retail business needs
              </h2>
              <p className="mt-3 text-muted-foreground">
                No separate tools for the till, the warehouse, and the website. One system, kept
                in sync automatically.
              </p>
            </div>
            <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((f) => (
                <div
                  key={f.title}
                  className="rounded-xl border border-border bg-card p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <f.icon className="size-5" />
                  </div>
                  <h3 className="mt-4 font-medium">{f.title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Install on every device */}
        <section className="border-y border-border bg-card/50 px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-4xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight">Works on every device you own</h2>
            <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
              No app store, no separate download. Log in once on any device and install it
              straight from your browser — it works and updates exactly like a real app.
            </p>
            <p className="mx-auto mt-2 max-w-xl text-xs text-muted-foreground">
              On iPhone or iPad, open this page in <span className="font-medium">Safari</span> to
              install it — that&apos;s an Apple rule for every app like this, not just TillOrbit.
            </p>
            <div className="mt-10 grid grid-cols-2 gap-6 sm:grid-cols-4">
              {[
                { icon: Smartphone, label: "iPhone" },
                { icon: Smartphone, label: "Android" },
                { icon: Laptop, label: "Mac" },
                { icon: Monitor, label: "Windows" },
              ].map((d) => (
                <div key={d.label} className="flex flex-col items-center gap-2">
                  <div className="flex size-14 items-center justify-center rounded-xl border border-border bg-background">
                    <d.icon className="size-6 text-muted-foreground" />
                  </div>
                  <p className="text-sm font-medium">{d.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Get started / lead form */}
        <section id="get-started" className="px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-5xl">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:items-center">
              <div>
                <h2 className="text-3xl font-semibold tracking-tight">
                  Ready to run your shop better?
                </h2>
                <p className="mt-3 text-muted-foreground">
                  Tell us a bit about your business and we&apos;ll set you up — pricing that fits a
                  single shop or a chain of twenty, with a real person to talk to.
                </p>
                <ul className="mt-6 space-y-3 text-sm">
                  {[
                    "Set up with your own products and staff",
                    "Connect your existing Shopify store (optional)",
                    "Train your team using the built-in staff guide",
                    "No commitment — talk to us first",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
                  <Lock className="size-3.5" />
                  Your information is only used to get in touch with you about TillOrbit.
                </div>
              </div>
              <LeadForm />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border px-4 py-10 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <Logo markClassName="size-5" wordmarkClassName="text-sm font-semibold" />
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Backend Billion Pakistan. All rights reserved.
          </p>
          <Link href="/login" className="text-xs text-muted-foreground hover:underline">
            Already have an account? Log in
          </Link>
        </div>
      </footer>
    </div>
  );
}
