import { formatDayMonth } from "./whatsapp";

const WEEKDAY_NAMES = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

function addDaysISO(dateISO: string, days: number): string {
  const d = new Date(`${dateISO}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "Bugün", "Yarın", or "12 Aralık Cuma" — relative to the given (Istanbul) today. */
export function dayLabel(dateISO: string, todayISO: string): string {
  if (dateISO === todayISO) return "Bugün";
  if (dateISO === addDaysISO(todayISO, 1)) return "Yarın";
  const weekday = WEEKDAY_NAMES[new Date(`${dateISO}T12:00:00Z`).getUTCDay()];
  return `${formatDayMonth(dateISO)} ${weekday}`;
}

/** Still ahead of "now": a later day, or today at/after the current minute. */
export function isUpcoming(dateISO: string, time: string, now: { date: string; minutes: number }): boolean {
  if (dateISO !== now.date) return dateISO > now.date;
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m >= now.minutes;
}
