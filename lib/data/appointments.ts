import { createClient } from "@/lib/supabase/server";
import type { Appointment } from "@/lib/types/database";

export type AppointmentWithService = Appointment & {
  services_or_items: { name: string } | null;
  staff: { name: string } | null;
};

export async function getAppointmentsForDate(
  businessId: string,
  date: string
): Promise<AppointmentWithService[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("appointments")
    .select("*, services_or_items(name), staff(name)")
    .eq("business_id", businessId)
    .eq("appointment_date", date)
    .order("appointment_time", { ascending: true });

  return (data as unknown as AppointmentWithService[]) ?? [];
}

/**
 * Pending and confirmed bookings from today on, soonest first. The caller
 * drops today's ones whose start time has already passed.
 */
export async function getUpcomingAppointments(
  businessId: string,
  fromDate: string,
  limit = 100
): Promise<AppointmentWithService[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("appointments")
    .select("*, services_or_items(name), staff(name)")
    .eq("business_id", businessId)
    .in("status", ["pending", "confirmed"])
    .gte("appointment_date", fromDate)
    .order("appointment_date", { ascending: true })
    .order("appointment_time", { ascending: true })
    .limit(limit);

  return (data as unknown as AppointmentWithService[]) ?? [];
}

/**
 * Pending bookings whose start time hasn't passed yet — the same set the
 * "Onay bekleyenler" list shows, so the menu badge and the list agree.
 */
export async function countUpcomingPending(
  businessId: string,
  now: { date: string; minutes: number }
): Promise<number> {
  const hh = String(Math.floor(now.minutes / 60)).padStart(2, "0");
  const mm = String(now.minutes % 60).padStart(2, "0");
  const supabase = await createClient();
  const { count } = await supabase
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("business_id", businessId)
    .eq("status", "pending")
    .or(`appointment_date.gt.${now.date},and(appointment_date.eq.${now.date},appointment_time.gte.${hh}:${mm})`);
  return count ?? 0;
}
