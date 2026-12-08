export type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export type DayHours = { open: string; close: string } | null; // null = closed that day
export type WorkingHours = Record<DayKey, DayHours>;

export const WEEKDAYS: { key: DayKey; label: string }[] = [
  { key: "mon", label: "Pazartesi" },
  { key: "tue", label: "Salı" },
  { key: "wed", label: "Çarşamba" },
  { key: "thu", label: "Perşembe" },
  { key: "fri", label: "Cuma" },
  { key: "sat", label: "Cumartesi" },
  { key: "sun", label: "Pazar" },
];

// JS getDay(): 0 = Sunday.
const JS_DAY_TO_KEY: DayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export const SLOT_STEP_MINUTES = 30;
const DEFAULT_DAY: DayHours = { open: "09:00", close: "19:00" };

// Businesses that never set hours keep the old fixed 09:00–19:00, every day.
export const DEFAULT_WORKING_HOURS: WorkingHours = Object.fromEntries(
  WEEKDAYS.map(({ key }) => [key, DEFAULT_DAY])
) as WorkingHours;

// "00:00" … "24:00" in 30-minute steps. "24:00" means midnight at the end of
// the day; hours that run past midnight aren't supported.
export const TIME_OPTIONS: string[] = Array.from({ length: 49 }, (_, i) => minutesToTime(i * SLOT_STEP_MINUTES));

export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.slice(0, 5).split(":").map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function isValidDay(value: unknown): value is NonNullable<DayHours> {
  if (!value || typeof value !== "object") return false;
  const { open, close } = value as Record<string, unknown>;
  return (
    typeof open === "string" &&
    typeof close === "string" &&
    TIME_OPTIONS.includes(open) &&
    TIME_OPTIONS.includes(close) &&
    timeToMinutes(open) < timeToMinutes(close)
  );
}

// Returns null when the value isn't a valid schedule (for rejecting bad form input).
export function validateWorkingHours(raw: unknown): WorkingHours | null {
  if (!raw || typeof raw !== "object") return null;
  const result = {} as WorkingHours;
  for (const { key } of WEEKDAYS) {
    const day = (raw as Record<string, unknown>)[key];
    if (day === null) result[key] = null;
    else if (isValidDay(day)) result[key] = { open: day.open, close: day.close };
    else return null;
  }
  return result;
}

// For reading what's stored: anything unexpected falls back to the default.
export function getWorkingHours(raw: unknown): WorkingHours {
  return validateWorkingHours(raw) ?? DEFAULT_WORKING_HOURS;
}

export function getHoursForDate(hours: WorkingHours, dateISO: string): DayHours {
  return hours[JS_DAY_TO_KEY[new Date(`${dateISO}T12:00:00Z`).getUTCDay()]];
}

export function getHoursForJsDay(hours: WorkingHours, jsDay: number): DayHours {
  return hours[JS_DAY_TO_KEY[jsDay]];
}

// Every business on the platform is in Turkey, so server-side "now" is pinned
// to Istanbul time rather than whatever zone the server happens to run in.
export function nowInIstanbul(): { date: string; minutes: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Istanbul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value])
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}
