import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// CLAUDE.md golden rule 8: product names never include brand names —
// this matters for seed/demo data too. A plain string search over the
// script's own source is enough to catch an accidental regression
// without needing to run it against a real database.
const BANNED_BRAND_WORDS = [
  "nike",
  "adidas",
  "jordan",
  "air force",
  "samba",
  "yeezy",
  "puma",
  "reebok",
  "converse",
  "vans",
  "new balance",
];

describe("seed-demo-store script", () => {
  const source = readFileSync(join(__dirname, "seed-demo-store.mjs"), "utf8").toLowerCase();

  it("never mentions a real shoe brand name", () => {
    for (const word of BANNED_BRAND_WORDS) {
      expect(source).not.toContain(word);
    }
  });
});
