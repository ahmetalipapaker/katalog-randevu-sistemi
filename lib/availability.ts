// There's no business-hours table in the schema yet, so a fixed default
// working-hours window is used for every business. This is the piece to
// revisit first if real operating hours get added later.
export const OPEN_TIME_MINUTES = 9 * 60; // 09:00
export const CLOSE_TIME_MINUTES = 19 * 60; // 19:00
export const SLOT_STEP_MINUTES = 30;

export function timeStringToMinutes(time: string): number {
  const [hours, minutes] = time.slice(0, 5).split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesToTimeString(minutes: number): string {
  const hours = Math.floor(minutes / 60).toString().padStart(2, "0");
  const mins = (minutes % 60).toString().padStart(2, "0");
  return `${hours}:${mins}`;
}

interface ExistingAppointment {
  appointment_time: string;
  end_time: string | null;
}

interface GenerateSlotsParams {
  date: string; // YYYY-MM-DD
  durationMinutes: number;
  checkOverlap: boolean;
  existingAppointments: ExistingAppointment[];
}

export function generateAvailableSlots({
  date,
  durationMinutes,
  checkOverlap,
  existingAppointments,
}: GenerateSlotsParams): string[] {
  const now = new Date();
  const isToday = date === now.toISOString().slice(0, 10);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const slots: string[] = [];

  for (
    let start = OPEN_TIME_MINUTES;
    start + durationMinutes <= CLOSE_TIME_MINUTES;
    start += SLOT_STEP_MINUTES
  ) {
    if (isToday && start <= nowMinutes) continue;

    if (checkOverlap) {
      const end = start + durationMinutes;
      const overlaps = existingAppointments.some((appt) => {
        const apptStart = timeStringToMinutes(appt.appointment_time);
        const apptEnd = appt.end_time
          ? timeStringToMinutes(appt.end_time)
          : apptStart + SLOT_STEP_MINUTES;
        return start < apptEnd && apptStart < end;
      });
      if (overlaps) continue;
    }

    slots.push(minutesToTimeString(start));
  }

  return slots;
}
