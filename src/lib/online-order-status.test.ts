import { describe, expect, it } from "vitest";
import { ALLOWED_TRANSITIONS, ONLINE_ORDER_STATUSES, STATUS_LABELS } from "./online-order-status";

describe("online-order-status", () => {
  it("has a label for every status", () => {
    for (const status of ONLINE_ORDER_STATUSES) {
      expect(STATUS_LABELS[status]).toBeTruthy();
    }
  });

  it("matches the SPEC §8.2 transition table", () => {
    expect(ALLOWED_TRANSITIONS).toEqual({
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
    });
  });

  it("final statuses (return_received, cancelled) have no allowed transitions", () => {
    expect(ALLOWED_TRANSITIONS.return_received).toHaveLength(0);
    expect(ALLOWED_TRANSITIONS.cancelled).toHaveLength(0);
  });
});
