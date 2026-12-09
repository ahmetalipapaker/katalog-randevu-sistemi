import { describe, expect, it } from "vitest";
import { dayLabel, isUpcoming } from "./date-labels";

describe("dayLabel", () => {
  it("names today and tomorrow", () => {
    expect(dayLabel("2026-12-09", "2026-12-09")).toBe("Bugün");
    expect(dayLabel("2026-12-10", "2026-12-09")).toBe("Yarın");
  });
  it("crosses month and year ends", () => {
    expect(dayLabel("2027-01-01", "2026-12-31")).toBe("Yarın");
  });
  it("uses date and weekday otherwise", () => {
    expect(dayLabel("2026-12-11", "2026-12-09")).toBe("11 Aralık Cuma");
  });
});

describe("isUpcoming", () => {
  const now = { date: "2026-12-09", minutes: 15 * 60 };
  it("keeps later days and later times today", () => {
    expect(isUpcoming("2026-12-10", "09:00:00", now)).toBe(true);
    expect(isUpcoming("2026-12-09", "15:00:00", now)).toBe(true);
  });
  it("drops past times and days", () => {
    expect(isUpcoming("2026-12-09", "14:30:00", now)).toBe(false);
    expect(isUpcoming("2026-12-08", "20:00:00", now)).toBe(false);
  });
});
