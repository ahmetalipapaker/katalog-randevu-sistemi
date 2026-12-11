import { createClient } from "@/lib/supabase/server";
import { emptyGrid, type InterestGrid } from "@/lib/social/best-time";
import { getHoursForJsDay, getWorkingHours, nowInIstanbul } from "@/lib/working-hours";
import type { Business } from "@/lib/types/database";

function weekdayOf(dateISO: string): number {
  return new Date(`${dateISO}T12:00:00Z`).getUTCDay();
}

function addDays(dateISO: string, days: number): string {
  const d = new Date(`${dateISO}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * When customers show interest, by weekday and hour: page visits if they're
 * tracked, otherwise booked time slots. Null when there's nothing yet.
 */
export async function getInterestGrid(businessId: string): Promise<InterestGrid | null> {
  const supabase = await createClient();
  const today = nowInIstanbul().date;

  const { data: visits, error } = await supabase.rpc("page_event_counts", {
    p_business_id: businessId,
    p_from: `${addDays(today, -30)}T00:00:00+03:00`,
    p_to: new Date().toISOString(),
  });
  if (!error && visits) {
    const grid = emptyGrid();
    let total = 0;
    for (const row of visits) {
      if (row.kind !== "visit") continue;
      grid[weekdayOf(row.day)][row.hour] += Number(row.n);
      total += Number(row.n);
    }
    if (total >= 15) return grid;
  }

  const { data: bookings } = await supabase
    .from("appointments")
    .select("appointment_date, appointment_time, status")
    .eq("business_id", businessId)
    .gte("appointment_date", addDays(today, -60))
    .neq("status", "cancelled");
  if (!bookings || bookings.length === 0) return null;
  const grid = emptyGrid();
  for (const b of bookings) {
    grid[weekdayOf(b.appointment_date)][Number(b.appointment_time.slice(0, 2))] += 1;
  }
  return grid;
}

/** Non-cancelled bookings per weekday over the last 8 weeks (index 0 = Pazar). */
export async function getBookingsByWeekday(businessId: string): Promise<number[] | null> {
  const supabase = await createClient();
  const today = nowInIstanbul().date;
  const { data } = await supabase
    .from("appointments")
    .select("appointment_date")
    .eq("business_id", businessId)
    .gte("appointment_date", addDays(today, -56))
    .lte("appointment_date", today)
    .neq("status", "cancelled");
  if (!data || data.length === 0) return null;
  const counts = Array(7).fill(0);
  for (const row of data) counts[weekdayOf(row.appointment_date)] += 1;
  return counts;
}

export function openWeekdays(business: Business): number[] {
  const hours = getWorkingHours(business.working_hours);
  return [0, 1, 2, 3, 4, 5, 6].filter((d) => getHoursForJsDay(hours, d) !== null);
}
