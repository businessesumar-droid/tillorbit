import type { Database } from "@/lib/supabase/database.types";

export type OnlineOrderStatus = Database["public"]["Enums"]["online_order_status"];

// SPEC.md §8.1 display order and §5.13 tab labels.
export const ONLINE_ORDER_STATUSES: OnlineOrderStatus[] = [
  "pending",
  "confirmed",
  "ready_for_pickup",
  "with_courier",
  "delivered",
  "returned",
  "return_received",
  "duplicate",
  "fake",
  "cancelled",
];

export const STATUS_LABELS: Record<OnlineOrderStatus, string> = {
  pending: "To confirm",
  confirmed: "Confirmed",
  ready_for_pickup: "Ready for pickup",
  with_courier: "With courier",
  delivered: "Delivered",
  returned: "Returned",
  return_received: "Return received",
  duplicate: "Duplicate",
  fake: "Fake",
  cancelled: "Cancelled",
};

// SPEC.md §8.2 — the only normal (non-override) transitions.
export const ALLOWED_TRANSITIONS: Record<OnlineOrderStatus, OnlineOrderStatus[]> = {
  pending: ["confirmed", "cancelled", "duplicate", "fake"],
  duplicate: ["pending", "cancelled"],
  fake: ["pending", "cancelled"],
  confirmed: ["ready_for_pickup", "cancelled"],
  ready_for_pickup: ["with_courier", "cancelled"],
  with_courier: ["delivered", "returned"],
  delivered: ["returned"],
  returned: ["return_received"],
  return_received: [],
  cancelled: [],
};
