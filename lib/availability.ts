import {
  SLOT_STEP_MINUTES,
  minutesToTime,
  nowInIstanbul,
  timeToMinutes,
  type DayHours,
} from "./working-hours";

interface ExistingAppointment {
  appointment_time: string;
  end_time: string | null;
}

interface GenerateSlotsParams {
  date: string; // YYYY-MM-DD
  dayHours: DayHours;
  durationMinutes: number;
  checkOverlap: boolean;
  existingAppointments: ExistingAppointment[];
}

export function generateAvailableSlots({
  date,
  dayHours,
  durationMinutes,
  checkOverlap,
  existingAppointments,
}: GenerateSlotsParams): string[] {
  if (!dayHours) return [];

  const now = nowInIstanbul();
  if (date < now.date) return [];
  const isToday = date === now.date;

  const open = timeToMinutes(dayHours.open);
  const close = timeToMinutes(dayHours.close);
  const slots: string[] = [];

  for (let start = open; start + durationMinutes <= close; start += SLOT_STEP_MINUTES) {
    if (isToday && start <= now.minutes) continue;

    if (checkOverlap) {
      const end = start + durationMinutes;
      const overlaps = existingAppointments.some((appt) => {
        const apptStart = timeToMinutes(appt.appointment_time);
        const apptEnd = appt.end_time ? timeToMinutes(appt.end_time) : apptStart + SLOT_STEP_MINUTES;
        return start < apptEnd && apptStart < end;
      });
      if (overlaps) continue;
    }

    slots.push(minutesToTime(start));
  }

  return slots;
}

// Server-side guard for createBooking: the same rules the slot list applies,
// minus overlap (the database trigger handles that).
export function isBookableTime(date: string, time: string, dayHours: DayHours, durationMinutes: number): boolean {
  if (!dayHours || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}/.test(time)) return false;
  const start = timeToMinutes(time);
  const now = nowInIstanbul();
  if (date < now.date || (date === now.date && start <= now.minutes)) return false;
  return (
    start % SLOT_STEP_MINUTES === 0 &&
    start >= timeToMinutes(dayHours.open) &&
    start + durationMinutes <= timeToMinutes(dayHours.close)
  );
}
