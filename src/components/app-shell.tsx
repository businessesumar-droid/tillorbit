"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  Boxes,
  Building2,
  CircleHelp,
  DatabaseBackup,
  Home,
  LogOut,
  Menu,
  Package,
  PackagePlus,
  Receipt,
  ScrollText,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Store,
  TriangleAlert,
  Truck,
  Undo2,
  UserCog,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { CommandPalette } from "@/components/command-palette";
import { ShortcutsHelp } from "@/components/shortcuts-help";
import { cn } from "@/lib/utils";

export type NavItem = { href: string; label: string; icon: string };
export type NavSection = { label: string; items: NavItem[] };

export const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  home: Home,
  "shopping-cart": ShoppingCart,
  wallet: Wallet,
  receipt: Receipt,
  "undo-2": Undo2,
  package: Package,
  boxes: Boxes,
  "package-plus": PackagePlus,
  "sliders-horizontal": SlidersHorizontal,
  "shopping-bag": ShoppingBag,
  users: Users,
  "triangle-alert": TriangleAlert,
  "bar-chart-3": BarChart3,
  "scroll-text": ScrollText,
  "user-cog": UserCog,
  "user-round": UserRound,
  "building-2": Building2,
  store: Store,
  "database-backup": DatabaseBackup,
  truck: Truck,
  "shield-check": ShieldCheck,
  "circle-help": CircleHelp,
};

function NavLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`));
  const Icon = ICONS[item.icon] ?? Home;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
        active
          ? "bg-sidebar-primary/15 text-sidebar-primary-foreground"
          : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
      )}
    >
      <Icon className={cn("size-4 shrink-0", active && "text-sidebar-primary")} />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

function SidebarContent({
  sections,
  storeName,
  roleLabel,
  onSignOut,
  alertCount = 0,
  onNavigate,
}: {
  sections: NavSection[];
  storeName: string;
  roleLabel: string;
  onSignOut: () => void;
  alertCount?: number;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-4 py-5">
        <Logo
          markClassName="size-7"
          wordmarkClassName="text-base font-semibold tracking-tight text-sidebar-foreground"
        />
      </div>
      <div className="mx-4 mb-3 flex items-center gap-2 rounded-lg bg-sidebar-accent/60 px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-sidebar-foreground">{storeName}</p>
          <p className="truncate text-xs text-sidebar-foreground/60 capitalize">{roleLabel}</p>
        </div>
        <Link
          href="/"
          onClick={onNavigate}
          aria-label={alertCount > 0 ? `${alertCount} things need attention` : "No alerts"}
          className="relative shrink-0 rounded-md p-1.5 text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground"
        >
          <Bell className="size-4" />
          {alertCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-destructive text-[9px] font-semibold text-white">
              {alertCount > 9 ? "9+" : alertCount}
            </span>
          )}
        </Link>
      </div>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event("tillorbit:open-search"))}
        className="mx-4 mb-3 flex items-center gap-2 rounded-md border border-sidebar-border px-3 py-1.5 text-left text-sm text-sidebar-foreground/60 hover:bg-sidebar-accent/60"
      >
        <Search className="size-3.5 shrink-0" />
        <span className="flex-1">Search</span>
        <kbd className="rounded border border-sidebar-border px-1 py-0.5 text-[10px]">⌘K</kbd>
      </button>
      <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-4">
        {sections.map((section) => (
          <div key={section.label}>
            <p className="px-3 pb-1 text-[0.65rem] font-semibold tracking-wider text-sidebar-foreground/40 uppercase">
              {section.label}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <NavLink key={item.href} item={item} onNavigate={onNavigate} />
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="space-y-0.5 border-t border-sidebar-border p-3">
        <ThemeToggle className="w-full font-medium hover:text-sidebar-accent-foreground" />
        <Link
          href="/select-store"
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          <Store className="size-4 shrink-0" />
          Switch store
        </Link>
        <form action={onSignOut}>
          <button
            type="submit"
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <LogOut className="size-4 shrink-0" />
            Log out
          </button>
        </form>
      </div>
    </div>
  );
}

export function AppShell({
  sections,
  storeName,
  roleLabel,
  onSignOut,
  alertCount = 0,
  children,
}: {
  sections: NavSection[];
  storeName: string;
  roleLabel: string;
  onSignOut: () => void;
  alertCount?: number;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen">
      <CommandPalette sections={sections} />
      <ShortcutsHelp />
      <aside className="hidden w-64 shrink-0 bg-sidebar lg:flex">
        <SidebarContent
          sections={sections}
          storeName={storeName}
          roleLabel={roleLabel}
          onSignOut={onSignOut}
          alertCount={alertCount}
        />
      </aside>

      <div
        className={cn(
          "fixed inset-0 z-50 lg:hidden",
          mobileOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
        aria-hidden={!mobileOpen}
      >
        <button
          aria-label="Close menu"
          className={cn(
            "absolute inset-0 bg-black/40 transition-opacity duration-200",
            mobileOpen ? "opacity-100" : "opacity-0",
          )}
          tabIndex={mobileOpen ? 0 : -1}
          onClick={() => setMobileOpen(false)}
        />
        <aside
          className={cn(
            "absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-sidebar shadow-xl transition-transform duration-200 ease-out",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <button
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
            tabIndex={mobileOpen ? 0 : -1}
            className="absolute top-4 right-3 rounded-md p-1.5 text-sidebar-foreground/60 hover:bg-sidebar-accent"
          >
            <X className="size-5" />
          </button>
          <SidebarContent
            sections={sections}
            storeName={storeName}
            roleLabel={roleLabel}
            onSignOut={onSignOut}
            alertCount={alertCount}
            onNavigate={() => setMobileOpen(false)}
          />
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col bg-background">
        <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-3 lg:hidden">
          <button
            aria-label="Open menu"
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
          >
            <Menu className="size-5" />
          </button>
          <Logo markClassName="size-6" wordmarkClassName="text-sm font-semibold" />
        </header>
        <div key={pathname} className="min-w-0 flex-1 animate-in fade-in slide-in-from-bottom-1 duration-300">
          {children}
        </div>
      </div>
    </div>
  );
}
