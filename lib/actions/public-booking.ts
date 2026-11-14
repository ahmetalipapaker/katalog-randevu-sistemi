"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { generateAvailableSlots } from "@/lib/availability";

export interface BookingInput {
  businessId: string;
  serviceId: string | null;
  staffId: string | null;
  date: string;
  time: string;
  customerName: string;
  customerPhone: string;
}

export interface BookingActionState {
  error: string | null;
  appointmentId?: string;
}

export async function getAvailableSlots(
  businessId: string,
  staffId: string | null,
  date: string,
  durationMinutes: number,
  checkOverlap: boolean
): Promise<string[]> {
  const supabase = await createClient();
  // Mirrors the overlap trigger's "staff_id is not distinct from" check:
  // no staff selected -> only compare against other staff-less bookings,
  // a staff member selected -> only compare against that staff's bookings.
  let query = supabase
    .from("appointment_availability")
    .select("appointment_time, end_time")
    .eq("business_id", businessId)
    .eq("appointment_date", date)
    .neq("status", "cancelled");
  query = staffId ? query.eq("staff_id", staffId) : query.is("staff_id", null);

  const { data } = await query;

  return generateAvailableSlots({
    date,
    durationMinutes,
    checkOverlap,
    existingAppointments: data ?? [],
  });
}

export async function createBooking(input: BookingInput): Promise<BookingActionState> {
  const customerName = input.customerName.trim();
  const customerPhone = input.customerPhone.trim();

  if (!customerName || !customerPhone) {
    return { error: "Ad soyad ve telefon gerekli." };
  }
  if (!input.time) {
    return { error: "Lütfen bir saat seçin." };
  }

  // Generated here (rather than left to the DB default) so we can hand the
  // customer a cancellation link without needing a SELECT back — RLS blocks
  // anonymous SELECT on this table (it holds PII), which would otherwise
  // also filter out the RETURNING clause of the insert.
  const appointmentId = crypto.randomUUID();

  const supabase = await createClient();
  const { error } = await supabase.from("appointments").insert({
    id: appointmentId,
    business_id: input.businessId,
    service_id: input.serviceId,
    staff_id: input.staffId,
    customer_name: customerName,
    customer_phone: customerPhone,
    appointment_date: input.date,
    appointment_time: input.time,
  });

  if (error) {
    if (error.message.includes("overlaps")) {
      return { error: "Bu saat az önce doldu, lütfen başka bir saat seçin." };
    }
    return { error: error.message };
  }

  revalidatePath("/dashboard/appointments");
  return { error: null, appointmentId };
}
