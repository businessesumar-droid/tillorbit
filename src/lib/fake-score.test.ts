import { describe, expect, it } from "vitest";
import { computeFakeScore, type FakeScoreInput } from "./fake-score";

const BASE: FakeScoreInput = {
  phoneNormalized: "03001234567",
  blacklisted: false,
  refusedOrReturnedCount: 0,
  customerName: "Ali Khan",
  address: "House 12, Street 5, Gulshan",
  maxLineQty: 1,
  paymentType: "prepaid",
  total: 2000,
  highCodAmount: 25000,
};

describe("computeFakeScore", () => {
  it("scores 0 with no reasons for a clean order", () => {
    expect(computeFakeScore(BASE)).toEqual({ score: 0, reasons: [] });
  });

  it("+50 when the phone didn't normalize to a valid PK mobile", () => {
    const result = computeFakeScore({ ...BASE, phoneNormalized: null });
    expect(result.score).toBe(50);
    expect(result.reasons).toContain("Phone is not a valid Pakistani mobile number");
  });

  it("+60 when the phone or customer is blacklisted", () => {
    const result = computeFakeScore({ ...BASE, blacklisted: true });
    expect(result.score).toBe(60);
  });

  it("+40 when the customer has 2+ refused/returned orders", () => {
    expect(computeFakeScore({ ...BASE, refusedOrReturnedCount: 2 }).score).toBe(40);
    expect(computeFakeScore({ ...BASE, refusedOrReturnedCount: 1 }).score).toBe(0);
  });

  it("+20 for a name with fewer than 3 letters", () => {
    expect(computeFakeScore({ ...BASE, customerName: "Al" }).score).toBe(20);
  });

  it("+20 for a digits-only name", () => {
    expect(computeFakeScore({ ...BASE, customerName: "12345" }).score).toBe(20);
  });

  it("+20 for a test-word name", () => {
    for (const name of ["test", "abc", "asdf", "xyz", "Test"]) {
      expect(computeFakeScore({ ...BASE, customerName: name }).score).toBe(20);
    }
  });

  it("+20 for an address shorter than 15 characters", () => {
    expect(computeFakeScore({ ...BASE, address: "Short St" }).score).toBe(20);
  });

  it("+15 when the same variant's qty is more than 5", () => {
    expect(computeFakeScore({ ...BASE, maxLineQty: 6 }).score).toBe(15);
    expect(computeFakeScore({ ...BASE, maxLineQty: 5 }).score).toBe(0);
  });

  it("+10 for a high COD total, but not for the same total prepaid", () => {
    expect(computeFakeScore({ ...BASE, paymentType: "cod", total: 25000 }).score).toBe(10);
    expect(computeFakeScore({ ...BASE, paymentType: "prepaid", total: 25000 }).score).toBe(0);
  });

  it("caps the total score at 100", () => {
    const result = computeFakeScore({
      phoneNormalized: null,
      blacklisted: true,
      refusedOrReturnedCount: 3,
      customerName: "test",
      address: "x",
      maxLineQty: 10,
      paymentType: "cod",
      total: 30000,
      highCodAmount: 25000,
    });
    expect(result.score).toBe(100);
    expect(result.reasons).toHaveLength(7);
  });
});
