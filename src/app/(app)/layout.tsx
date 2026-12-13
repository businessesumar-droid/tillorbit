import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentMember } from "@/lib/current-member";
import { signOut } from "../login/actions";

type NavItem = {
  href: string;
  label: string;
  show: (m: { role: string | null; isBbpAdmin: boolean }) => boolean;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", show: () => true },
  {
    href: "/pos",
    label: "New sale",
    show: (m) =>
      m.role === "owner" || m.role === "manager" || m.role === "cashier" || m.isBbpAdmin,
  },
  {
    href: "/sales",
    label: "Sales history",
    show: (m) =>
      m.role === "owner" || m.role === "manager" || m.role === "cashier" || m.isBbpAdmin,
  },
  {
    href: "/returns",
    label: "Returns",
    show: (m) =>
      m.role === "owner" || m.role === "manager" || m.role === "cashier" || m.isBbpAdmin,
  },
  {
    href: "/register",
    label: "Register",
    show: (m) =>
      m.role === "owner" || m.role === "manager" || m.role === "cashier" || m.isBbpAdmin,
  },
  { href: "/products", label: "Products", show: () => true },
  { href: "/stock", label: "Stock", show: () => true },
  {
    href: "/orders",
    label: "Online orders",
    show: (m) =>
      m.role === "owner" || m.role === "manager" || m.role === "order_agent" || m.isBbpAdmin,
  },
  {
    href: "/customers",
    label: "Customers",
    show: (m) =>
      m.role === "owner" || m.role === "manager" || m.role === "order_agent" || m.isBbpAdmin,
  },
  {
    href: "/stock-in",
    label: "Stock in",
    show: (m) =>
      m.role === "owner" || m.role === "manager" || m.role === "warehouse" || m.isBbpAdmin,
  },
  {
    href: "/stock-adjust",
    label: "Stock adjust",
    show: (m) =>
      m.role === "owner" || m.role === "manager" || m.role === "warehouse" || m.isBbpAdmin,
  },
  {
    href: "/settings/users",
    label: "Settings — Users",
    show: (m) => m.role === "owner" || m.isBbpAdmin,
  },
  {
    href: "/sync-problems",
    label: "Sync problems",
    show: (m) => m.role === "owner" || m.role === "manager" || m.isBbpAdmin,
  },
  {
    href: "/settings/shopify",
    label: "Settings — Shopify",
    show: (m) => m.role === "owner" || m.isBbpAdmin,
  },
  {
    href: "/settings/backup",
    label: "Settings — Backup",
    show: (m) => m.role === "owner" || m.isBbpAdmin,
  },
  {
    href: "/settings/postex",
    label: "Settings — PostEx",
    show: (m) => m.role === "owner" || m.isBbpAdmin,
  },
  {
    href: "/reports",
    label: "Reports",
    show: (m) => m.role === "owner" || m.role === "manager" || m.isBbpAdmin,
  },
  {
    href: "/audit-log",
    label: "Audit log",
    show: (m) => m.role === "owner" || m.role === "manager" || m.isBbpAdmin,
  },
  { href: "/bbp-admin", label: "BBP Admin", show: (m) => m.isBbpAdmin },
];

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const member = await getCurrentMember();
  if (!member) redirect("/select-store");

  const items = NAV_ITEMS.filter((item) => item.show(member));

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-56 flex-col border-r bg-white">
        <div className="border-b px-4 py-4">
          <p className="font-semibold">{member.storeName}</p>
          <p className="text-xs text-gray-500">
            {member.isBbpAdmin && member.role ? `bbp_admin · ${member.role}` : (member.role ?? "bbp_admin")}
          </p>
        </div>
        <nav className="flex-1 space-y-1 px-2 py-4 text-sm">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="block rounded-md px-3 py-2 text-gray-700 hover:bg-gray-100"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t p-2">
          <Link
            href="/select-store"
            className="block rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-gray-100"
          >
            Switch store
          </Link>
          <form action={signOut}>
            <button
              type="submit"
              className="block w-full rounded-md px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-100"
            >
              Log out
            </button>
          </form>
        </div>
      </aside>
      {/* min-w-0 overrides the flex item default of min-width:auto, which
          otherwise refuses to shrink this column below a wide table's
          intrinsic content width — the actual cause of a whole-page
          horizontal overflow on mobile, found while building the Level 7
          mobile layout check (BUILD_PLAN 7.8). Without it, overflow-x-auto
          on a table never gets a chance to kick in. */}
      <div className="min-w-0 flex-1 bg-gray-50">{children}</div>
    </div>
  );
}
