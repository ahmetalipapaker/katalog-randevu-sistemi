import { describe, expect, it } from "vitest";
import { runCheckup, type CheckupInput } from "./checkup";
import type { BookingSummary, EventSummary } from "./metrics";

const bookings = (extra: Partial<BookingSummary> = {}): BookingSummary => ({
  booked: 20,
  cancelled: 1,
  cancelRate: 5,
  repeatCustomers: 3,
  customers: 15,
  daily: {},
  heat: Array.from({ length: 7 }, () => Array(24).fill(0)),
  topHours: [],
  confirmHours: 2,
  ...extra,
});

const events = (extra: Partial<EventSummary> = {}): EventSummary => ({
  visits: 200,
  actions: {},
  sources: [
    { key: "qr", count: 60 },
    { key: "instagram", count: 50 },
    { key: "direct", count: 90 },
  ],
  daily: {},
  heat: Array.from({ length: 7 }, () => Array(24).fill(0)),
  ...extra,
});

const input = (extra: Partial<CheckupInput> = {}): CheckupInput => ({
  businessType: "barber",
  bookingEnabled: true,
  compareLabel: "geçen aya göre",
  bookings: bookings(),
  prevBookings: bookings(),
  events: events(),
  prevEvents: events(),
  stalePending: 0,
  closedWeekdays: [0],
  catalogHighTasks: 0,
  catalogScore: 9,
  profile: { logo: true, address: true, instagram: true, whatsapp: true, about: true },
  ...extra,
});

const ids = (x: ReturnType<typeof runCheckup>) => x.map((f) => f.id);

describe("runCheckup", () => {
  it("stays quiet for a healthy business", () => {
    expect(runCheckup(input())).toEqual([]);
  });

  it("raises booking problems as urgent, first", () => {
    const result = runCheckup(
      input({
        stalePending: 2,
        bookings: bookings({ booked: 12, cancelRate: 33, confirmHours: 9 }),
        prevBookings: bookings({ booked: 20 }),
      })
    );
    expect(ids(result)).toEqual(["stale-pending", "bookings-down", "cancellations", "slow-confirm"]);
    expect(result[1].title).toBe("Randevuların %40 düştü");
    expect(result[2].title).toContain("Her 3 randevudan 1'i");
  });

  it("celebrates growth", () => {
    const result = runCheckup(
      input({ bookings: bookings({ booked: 30, confirmHours: 0.5, repeatCustomers: 6 }), prevBookings: bookings({ booked: 20 }) })
    );
    expect(ids(result)).toEqual(expect.arrayContaining(["bookings-up", "fast-confirm", "high-repeat"]));
    expect(result.every((f) => f.level === "good")).toBe(true);
  });

  it("spots weak conversion, form drop-off, closed-day demand and an unused Instagram", () => {
    const heat = Array.from({ length: 7 }, () => Array(24).fill(0));
    heat[0][12] = 50;
    const result = runCheckup(
      input({
        bookings: bookings({ booked: 4 }),
        prevBookings: bookings({ booked: 4 }),
        events: events({
          actions: { booking_open: 20 },
          heat,
          sources: [{ key: "direct", count: 200 }],
        }),
      })
    );
    expect(ids(result)).toEqual(
      expect.arrayContaining(["low-conversion", "booking-dropoff", "closed-day-demand", "instagram-unused"])
    );
    expect(result.find((f) => f.id === "closed-day-demand")?.title).toContain("Pazar");
  });

  it("skips booking rules in no-booking mode and nudges sharing without visits", () => {
    const result = runCheckup(
      input({
        bookingEnabled: false,
        stalePending: 3,
        bookings: bookings({ cancelRate: 50 }),
        events: events({ visits: 0, sources: [] }),
      })
    );
    expect(ids(result)).toEqual(["no-visits"]);
  });

  it("reports catalog and profile gaps", () => {
    const result = runCheckup(
      input({
        catalogHighTasks: 2,
        catalogScore: 3,
        profile: { logo: false, address: false, instagram: false, whatsapp: true, about: true },
      })
    );
    expect(result.find((f) => f.id === "catalog")?.level).toBe("urgent");
    expect(result.find((f) => f.id === "profile")?.title).toBe("Profilinde eksik: logo, adres/konum");
  });
});
