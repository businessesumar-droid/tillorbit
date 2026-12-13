const TEST_WORDS = ["test", "abc", "asdf", "xyz"];

function letterCount(name: string): number {
  return (name.match(/\p{L}/gu) ?? []).length;
}

function hasSuspiciousName(name: string): boolean {
  const trimmed = name.trim();
  if (trimmed === "") return true;
  if (/^\d+$/.test(trimmed)) return true;
  if (letterCount(trimmed) < 3) return true;
  const lower = trimmed.toLowerCase();
  return TEST_WORDS.some((word) => lower === word || lower.split(/\s+/).includes(word));
}

export type FakeScoreInput = {
  /** Result of normalizePhonePK — null means it didn't normalize. */
  phoneNormalized: string | null;
  blacklisted: boolean;
  /** Customer's refused_count + returned_count. */
  refusedOrReturnedCount: number;
  customerName: string;
  address: string;
  /** Highest line quantity for a single variant in this order. */
  maxLineQty: number;
  paymentType: "cod" | "prepaid";
  total: number;
  highCodAmount: number;
};

export type FakeScoreResult = { score: number; reasons: string[] };

/**
 * SPEC §8.4 — fake score (0-100), computed on create and recalculated
 * when phone/address changes. Pure function: all store-settings and
 * customer-history lookups happen in the caller so this can be unit
 * tested per rule without touching the database.
 */
export function computeFakeScore(input: FakeScoreInput): FakeScoreResult {
  let score = 0;
  const reasons: string[] = [];

  if (input.phoneNormalized === null) {
    score += 50;
    reasons.push("Phone is not a valid Pakistani mobile number");
  }
  if (input.blacklisted) {
    score += 60;
    reasons.push("Phone or customer is blacklisted");
  }
  if (input.refusedOrReturnedCount >= 2) {
    score += 40;
    reasons.push("Customer has 2 or more refused/returned orders");
  }
  if (hasSuspiciousName(input.customerName)) {
    score += 20;
    reasons.push("Name looks fake (too short, digits only, or a test word)");
  }
  if (input.address.trim().length < 15) {
    score += 20;
    reasons.push("Address is shorter than 15 characters");
  }
  if (input.maxLineQty > 5) {
    score += 15;
    reasons.push("Same item ordered more than 5 times");
  }
  if (input.paymentType === "cod" && input.total >= input.highCodAmount) {
    score += 10;
    reasons.push("Cash on delivery total is high");
  }

  return { score: Math.min(score, 100), reasons };
}
