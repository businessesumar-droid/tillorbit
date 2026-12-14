import { redirect } from "next/navigation";
import { getCurrentMember } from "@/lib/current-member";
import { AppShell, type NavSection } from "@/components/app-shell";
import { signOut } from "../login/actions";

type Member = { role: string | null; isBbpAdmin: boolean };

const NAV_SECTIONS: { label: string; show?: (m: Member) => boolean; items: (NavSection["items"][number] & { show: (m: Member) => boolean })[] }[] = [
  {
    label: "Overview",
    items: [
      { href: "/", label: "Home", icon: "home", show: () => true },
      { href: "/help", label: "Help & training", icon: "circle-help", show: () => true },
    ],
  },
  {
    label: "Sell",
    items: [
      {
        href: "/pos",
        label: "New sale",
        icon: "shopping-cart",
        show: (m) => m.role === "owner" || m.role === "manager" || m.role === "cashier" || m.isBbpAdmin,
      },
      {
        href: "/register",
        label: "Register",
        icon: "wallet",
        show: (m) => m.role === "owner" || m.role === "manager" || m.role === "cashier" || m.isBbpAdmin,
      },
      {
        href: "/sales",
        label: "Sales history",
        icon: "receipt",
        show: (m) => m.role === "owner" || m.role === "manager" || m.role === "cashier" || m.isBbpAdmin,
      },
      {
        href: "/returns",
        label: "Returns",
        icon: "undo-2",
        show: (m) => m.role === "owner" || m.role === "manager" || m.role === "cashier" || m.isBbpAdmin,
      },
    ],
  },
  {
    label: "Catalog & stock",
    items: [
      { href: "/products", label: "Products", icon: "package", show: () => true },
      { href: "/stock", label: "Stock", icon: "boxes", show: () => true },
      {
        href: "/stock-in",
        label: "Stock in",
        icon: "package-plus",
        show: (m) => m.role === "owner" || m.role === "manager" || m.role === "warehouse" || m.isBbpAdmin,
      },
      {
        href: "/stock-adjust",
        label: "Stock adjust",
        icon: "sliders-horizontal",
        show: (m) => m.role === "owner" || m.role === "manager" || m.role === "warehouse" || m.isBbpAdmin,
      },
    ],
  },
  {
    label: "Online",
    items: [
      {
        href: "/orders",
        label: "Online orders",
        icon: "shopping-bag",
        show: (m) => m.role === "owner" || m.role === "manager" || m.role === "order_agent" || m.isBbpAdmin,
      },
      {
        href: "/customers",
        label: "Customers",
        icon: "users",
        show: (m) => m.role === "owner" || m.role === "manager" || m.role === "order_agent" || m.isBbpAdmin,
      },
      {
        href: "/sync-problems",
        label: "Sync problems",
        icon: "triangle-alert",
        show: (m) => m.role === "owner" || m.role === "manager" || m.isBbpAdmin,
      },
    ],
  },
  {
    label: "Insights",
    items: [
      {
        href: "/reports",
        label: "Reports",
        icon: "bar-chart-3",
        show: (m) => m.role === "owner" || m.role === "manager" || m.isBbpAdmin,
      },
      {
        href: "/audit-log",
        label: "Audit log",
        icon: "scroll-text",
        show: (m) => m.role === "owner" || m.role === "manager" || m.isBbpAdmin,
      },
    ],
  },
  {
    label: "Settings",
    items: [
      {
        href: "/settings/account",
        label: "My account",
        icon: "user-round",
        show: () => true,
      },
      {
        href: "/settings/business",
        label: "Business",
        icon: "building-2",
        show: (m) => m.role === "owner" || m.isBbpAdmin,
      },
      {
        href: "/settings/users",
        label: "Users",
        icon: "user-cog",
        show: (m) => m.role === "owner" || m.isBbpAdmin,
      },
      {
        href: "/settings/shopify",
        label: "Shopify",
        icon: "store",
        show: (m) => m.role === "owner" || m.isBbpAdmin,
      },
      {
        href: "/settings/backup",
        label: "Backup",
        icon: "database-backup",
        show: (m) => m.role === "owner" || m.isBbpAdmin,
      },
      {
        href: "/settings/postex",
        label: "PostEx",
        icon: "truck",
        show: (m) => m.role === "owner" || m.isBbpAdmin,
      },
    ],
  },
  {
    label: "BBP",
    items: [{ href: "/bbp-admin", label: "BBP Admin", icon: "shield-check", show: (m) => m.isBbpAdmin }],
  },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const member = await getCurrentMember();
  if (!member) redirect("/select-store");

  const sections: NavSection[] = NAV_SECTIONS.map((section) => ({
    label: section.label,
    items: section.items.filter((item) => item.show(member)).map(({ href, label, icon }) => ({ href, label, icon })),
  })).filter((section) => section.items.length > 0);

  const roleLabel =
    member.isBbpAdmin && member.role
      ? `bbp_admin · ${member.role}`
      : (member.role ?? "bbp_admin");

  return (
    <AppShell sections={sections} storeName={member.storeName} roleLabel={roleLabel} onSignOut={signOut}>
      {children}
    </AppShell>
  );
}
