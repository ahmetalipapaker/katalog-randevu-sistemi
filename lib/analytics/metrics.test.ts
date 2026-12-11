import { describe, expect, it } from "vitest";
import {
  percentChange,
  resolvePeriod,
  summarizeBookings,
  summarizeEvents,
  type BookingRow,
} from "./metrics";

describe("resolvePeriod", () => {
  it("compares month to date with the same days of last month", () => {
    expect(resolvePeriod("month", "2026-12-11")).toMatchObject({
      start: "2026-12-01",
      end: "2026-12-12",
      prevStart: "2026-11-01",
      prevEnd: "2026-11-12",
    });
  });
  it("caps the comparison at the shorter month", () => {
    expect(resolvePeriod("month", "2027-03-31")).toMatchObject({ prevStart: "2027-02-01", prevEnd: "2027-03-01" });
  });
  it("handles last month across a year boundary", () => {
    expect(resolvePeriod("last_month", "2027-01-05")).toMatchObject({
      start: "2026-12-01",
      end: "2027-01-01",
      prevStart: "2026-11-01",
      prevEnd: "2026-12-01",
    });
  });
  it("builds rolling windows", () => {
    expect(resolvePeriod("week", "2026-12-11")).toMatchObject({
      start: "2026-12-05",
      end: "2026-12-12",
      prevStart: "2026-11-28",
      prevEnd: "2026-12-05",
    });
  });
});

describe("percentChange", () => {
  it("rounds and needs a baseline", () => {
    expect(percentChange(24, 32)).toBe(-25);
    expect(percentChange(5, 0)).toBeNull();
  });
});

const row = (extra: Partial<BookingRow>): BookingRow => ({
  status: "confirmed",
  customer_phone: "0555 111 22 33",
  appointment_date: "2026-12-05",
  appointment_time: "14:00:00",
  created_at: "2026-12-04T10:00:00Z",
  confirmed_at: null,
  ...extra,
});

describe("summarizeBookings", () => {
  const now = { date: "2026-12-11", minutes: 12 * 60 };
  const range = { start: "2026-12-01", end: "2026-12-12" };

  it("counts only bookings whose time has come", () => {
    const s = summarizeBookings(
      [row({}), row({ appointment_date: "2026-12-11", appointment_time: "15:00:00" }), row({ appointment_date: "2026-12-20" })],
      range,
      now
    );
    expect(s.booked).toBe(1);
  });

  it("works out cancellations, repeats, hours and confirm speed", () => {
    const rows = [
      row({ confirmed_at: "2026-12-04T12:00:00Z" }),
      row({ customer_phone: "+90 555 111 2233", confirmed_at: "2026-12-04T14:00:00Z" }),
      row({ customer_phone: "0532", confirmed_at: "2026-12-04T11:00:00Z" }),
      row({ status: "cancelled", customer_phone: "0533" }),
      row({ status: "pending", customer_phone: "0534", appointment_time: "09:30:00" }),
    ];
    const s = summarizeBookings(rows, range, now);
    expect(s.booked).toBe(4);
    expect(s.cancelled).toBe(1);
    expect(s.cancelRate).toBe(20);
    expect(s.repeatCustomers).toBe(1);
    expect(s.topHours[0]).toEqual({ hour: "14:00", count: 3 });
    expect(s.confirmHours).toBe(2);
    expect(s.heat[6][14]).toBe(3);
  });
});

describe("summarizeEvents", () => {
  it("splits visits by day, hour and source and counts actions", () => {
    const s = summarizeEvents(
      [
        { day: "2026-12-05", hour: 18, kind: "visit", source: "qr", n: 10 },
        { day: "2026-12-05", hour: 19, kind: "visit", source: "", n: 4 },
        { day: "2026-12-06", hour: 12, kind: "directions", source: "maps", n: 3 },
        { day: "2026-11-30", hour: 12, kind: "visit", source: "qr", n: 99 },
      ],
      { start: "2026-12-01", end: "2026-12-12" }
    );
    expect(s.visits).toBe(14);
    expect(s.sources).toEqual([
      { key: "qr", count: 10 },
      { key: "direct", count: 4 },
    ]);
    expect(s.actions).toEqual({ directions: 3 });
    expect(s.daily["2026-12-05"]).toBe(14);
    expect(s.heat[6][18]).toBe(10);
  });
});
