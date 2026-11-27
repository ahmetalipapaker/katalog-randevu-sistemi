import { describe, expect, it } from "vitest";
import { generateAvailableSlots } from "./availability";

// Use a fixed future date so the "isToday" cutoff in generateAvailableSlots
// never trims slots based on the current time when these tests run.
const FUTURE_DATE = "2099-01-01";

describe("generateAvailableSlots", () => {
  it("fills the whole 09:00-19:00 window with 30-minute slots when nothing is booked", () => {
    const slots = generateAvailableSlots({
      date: FUTURE_DATE,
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
      durationMinutes: 30,
      checkOverlap: true,
      existingAppointments: [
        { appointment_time: "10:00", end_time: "11:00" },
      ],
    });

    expect(slots).not.toContain("10:00");
    expect(slots).not.toContain("10:30");
    expect(slots).toContain("09:30");
    expect(slots).toContain("11:00");
  });

  it("keeps a booked slot available when checkOverlap is false", () => {
    const slots = generateAvailableSlots({
      date: FUTURE_DATE,
      durationMinutes: 30,
      checkOverlap: false,
      existingAppointments: [
        { appointment_time: "10:00", end_time: "11:00" },
      ],
    });

    expect(slots).toContain("10:00");
  });
});
