import { describe, expect, it } from "vitest";
import { karachiDateString, karachiDayRangeUtc, toKarachiTime } from "./karachi-time";

describe("toKarachiTime", () => {
  it("formats a UTC instant into Asia/Karachi wall-clock time", () => {
    // 2026-12-12T11:35:00Z is 4:35 PM in Asia/Karachi (UTC+5).
    expect(toKarachiTime("2026-12-12T11:35:00.000Z")).toBe(
      "12 Dec 2026, 4:35 PM",
    );
  });

  it("accepts a Date instance", () => {
    expect(toKarachiTime(new Date("2026-01-01T00:00:00.000Z"))).toBe(
      "1 Jan 2026, 5:00 AM",
    );
  });
});

describe("karachiDateString", () => {
  it("returns the Karachi calendar day even when UTC is still the previous day", () => {
    // 2026-12-11T20:00:00Z is 2026-12-12T01:00 in Asia/Karachi.
    expect(karachiDateString(new Date("2026-12-11T20:00:00.000Z"))).toBe(
      "2026-12-12",
    );
  });
});

describe("karachiDayRangeUtc", () => {
  it("converts Karachi midnight to the correct UTC instant (UTC+5)", () => {
    // Karachi midnight on 2026-12-13 is 2026-12-12T19:00:00Z (5 hours earlier).
    const { fromUtc, toExclusiveUtc } = karachiDayRangeUtc(
      "2026-12-13",
      "2026-12-13",
    );
    expect(fromUtc).toBe("2026-12-12T19:00:00.000Z");
    expect(toExclusiveUtc).toBe("2026-12-13T19:00:00.000Z");
  });

  it("includes an event just after Karachi midnight in that day's range (the original bug)", () => {
    // 00:36 AM Karachi on 2026-12-13 = 2026-12-12T19:36:00Z — a naive
    // `${date}T00:00:00Z` filter for "2026-12-13" would wrongly exclude
    // this, since it only starts at 2026-12-13T00:00:00Z.
    const eventUtc = new Date("2026-12-12T19:36:00.000Z").getTime();
    const { fromUtc, toExclusiveUtc } = karachiDayRangeUtc(
      "2026-12-13",
      "2026-12-13",
    );
    expect(eventUtc).toBeGreaterThanOrEqual(new Date(fromUtc).getTime());
    expect(eventUtc).toBeLessThan(new Date(toExclusiveUtc).getTime());
  });

  it("spans multiple days inclusively", () => {
    const { fromUtc, toExclusiveUtc } = karachiDayRangeUtc(
      "2026-12-10",
      "2026-12-12",
    );
    expect(fromUtc).toBe("2026-12-09T19:00:00.000Z");
    expect(toExclusiveUtc).toBe("2026-12-12T19:00:00.000Z");
  });
});
