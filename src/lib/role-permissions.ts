/**
 * Plain-English description of exactly what each role can and can't
 * do — shown wherever a role is picked (Settings — Users, the
 * onboarding wizard) so an owner knows what they're giving someone
 * access to before they invite them. Mirrors the real `show()` checks
 * in `(app)/layout.tsx` and the role checks in each action — if those
 * change, update this too.
 */
export const ROLE_DESCRIPTIONS: Record<string, { can: string[]; cannot: string[] }> = {
  owner: {
    can: ["Everything — selling, stock, online orders, reports, settings, and managing staff."],
    cannot: [],
  },
  manager: {
    can: [
      "Sell at the till, open/close the register, process returns",
      "Receive stock and fix stock counts (with their own PIN)",
      "Manage online orders and customers",
      "View reports and the audit log",
    ],
    cannot: ["Add or remove staff", "Connect Shopify/PostEx, or download backups"],
  },
  cashier: {
    can: ["Sell at the till, open/close the register, process returns", "View products and stock"],
    cannot: [
      "Receive stock or fix stock counts",
      "See online orders, reports, or settings",
      "Give themselves a discount above their limit without a manager's PIN",
    ],
  },
  warehouse: {
    can: ["Receive new stock and print labels", "Fix stock counts (with a manager's PIN)", "View products and stock"],
    cannot: ["Use the till", "See online orders, reports, or settings"],
  },
  order_agent: {
    can: ["Manage online orders and customers", "View products and stock"],
    cannot: ["Use the till", "Receive or adjust stock", "See reports or settings"],
  },
};
