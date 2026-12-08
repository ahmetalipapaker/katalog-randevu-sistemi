import { describe, expect, it } from "vitest";
import { generateAvailableSlots, isBookableTime } from "./availability";
import {
  DEFAULT_WORKING_HOURS,
  getHoursForDate,
  validateWorkingHours,
  type WorkingHours,
} from "./working-hours";

// Use a fixed future date so the "isToday" cutoff in generateAvailableSlots
// never trims slots based on the current time when these tests run.
const FUTURE_DATE = "2099-01-01"; // Thursday
const DEFAULT_DAY = DEFAULT_WORKING_HOURS.thu;

describe("generateAvailableSlots", () => {
  it("fills the whole 09:00-19:00 window with 30-minute slots when nothing is booked", () => {
    const slots = generateAvailableSlots({
      date: FUTURE_DATE,
      dayHours: DEFAULT_DAY,
      durationMinutes: 30,
      checkOverlap: false,
      existingAppointments: [],
    });

    expect(slots[0]).toBe("09:00");
    expect(slots[slots.length - 1]).toBe("18:30");
    expect(slots).toHaveLength(20);
  });

  it("stops offering slots that would run past closing time for a longer duration", () => {
    const slots = generateAvailableSlots({
      date: FUTURE_DATE,
      dayHours: DEFAULT_DAY,
      durationMinutes: 60,
      checkOverlap: false,
      existingAppointments: [],
    });

    expect(slots[slots.length - 1]).toBe("18:00");
    slots.forEach((slot) => expect(slot <= "18:00").toBe(true));
  });

  it("removes slots that overlap an existing appointment when checkOverlap is true", () => {
    const slots = generateAvailableSlots({
      date: FUTURE_DATE,
      dayHours: DEFAULT_DAY,
      durationMinutes: 30,
      checkOverlap: true,
      existingAppointments: [{ appointment_time: "10:00", end_time: "11:00" }],
    });

    expect(slots).not.toContain("10:00");
    expect(slots).not.toContain("10:30");
    expect(slots).toContain("09:30");
    expect(slots).toContain("11:00");
  });

  it("keeps a booked slot available when checkOverlap is false", () => {
    const slots = generateAvailableSlots({
      date: FUTURE_DATE,
      dayHours: DEFAULT_DAY,
      durationMinutes: 30,
      checkOverlap: false,
      existingAppointments: [{ appointment_time: "10:00", end_time: "11:00" }],
    });

    expect(slots).toContain("10:00");
  });

  it("uses the business's own hours, up to midnight", () => {
    const slots = generateAvailableSlots({
      date: FUTURE_DATE,
      dayHours: { open: "12:00", close: "24:00" },
      durationMinutes: 30,
      checkOverlap: false,
      existingAppointments: [],
    });

    expect(slots[0]).toBe("12:00");
    expect(slots[slots.length - 1]).toBe("23:30");
  });

  it("offers nothing on a closed day", () => {
    const slots = generateAvailableSlots({
      date: FUTURE_DATE,
      dayHours: null,
      durationMinutes: 30,
      checkOverlap: false,
      existingAppointments: [],
    });

    expect(slots).toEqual([]);
  });

  it("offers nothing for a date in the past", () => {
    const slots = generateAvailableSlots({
      date: "2000-01-01",
      dayHours: DEFAULT_DAY,
      durationMinutes: 30,
      checkOverlap: false,
      existingAppointments: [],
    });

    expect(slots).toEqual([]);
  });
});

describe("isBookableTime", () => {
  it("accepts a slot inside opening hours", () => {
    expect(isBookableTime(FUTURE_DATE, "10:30", DEFAULT_DAY, 30)).toBe(true);
  });

  it("rejects a closed day, outside hours, overrunning close, off-grid times and past dates", () => {
    expect(isBookableTime(FUTURE_DATE, "10:30", null, 30)).toBe(false);
    expect(isBookableTime(FUTURE_DATE, "08:30", DEFAULT_DAY, 30)).toBe(false);
    expect(isBookableTime(FUTURE_DATE, "18:30", DEFAULT_DAY, 60)).toBe(false);
    expect(isBookableTime(FUTURE_DATE, "10:15", DEFAULT_DAY, 30)).toBe(false);
    expect(isBookableTime("2000-01-01", "10:30", DEFAULT_DAY, 30)).toBe(false);
  });
});

describe("working hours", () => {
  const week: WorkingHours = { ...DEFAULT_WORKING_HOURS, sat: { open: "10:00", close: "24:00" }, sun: null };

  it("maps a date to its weekday's hours", () => {
    expect(getHoursForDate(week, "2099-01-03")).toEqual({ open: "10:00", close: "24:00" }); // Saturday
    expect(getHoursForDate(week, "2099-01-04")).toBeNull(); // Sunday
    expect(getHoursForDate(week, "2099-01-05")).toEqual(DEFAULT_WORKING_HOURS.mon); // Monday
  });

  it("accepts a valid week and rejects close-before-open, bad times and missing days", () => {
    expect(validateWorkingHours(week)).toEqual(week);
    expect(validateWorkingHours({ ...week, mon: { open: "18:00", close: "09:00" } })).toBeNull();
    expect(validateWorkingHours({ ...week, mon: { open: "09:15", close: "18:00" } })).toBeNull();
    const withoutMonday: Record<string, unknown> = { ...week };
    delete withoutMonday.mon;
    expect(validateWorkingHours(withoutMonday)).toBeNull();
  });
});
