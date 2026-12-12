import { describe, expect, it } from "vitest";
import { karachiDateString, toKarachiTime } from "./karachi-time";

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
