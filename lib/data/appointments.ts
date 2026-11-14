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
