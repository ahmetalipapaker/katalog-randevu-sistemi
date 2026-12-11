"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateAvailableSlots, isBookableTime } from "@/lib/availability";
import { SLOT_STEP_MINUTES, getHoursForDate, getWorkingHours } from "@/lib/working-hours";
import { sendPushToBusiness } from "@/lib/push";
import { formatDayMonth } from "@/lib/whatsapp";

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

  const [{ data }, { data: business }] = await Promise.all([
    query,
    supabase.from("businesses").select("working_hours").eq("id", businessId).maybeSingle(),
  ]);

  return generateAvailableSlots({
    date,
    dayHours: getHoursForDate(getWorkingHours(business?.working_hours), date),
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

  const [{ data: business }, { data: service }] = await Promise.all([
    supabase.from("businesses").select("*").eq("id", input.businessId).maybeSingle(),
    input.serviceId
      ? supabase.from("services_or_items").select("name, duration_minutes").eq("id", input.serviceId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  // A missing row or column falls back to the default hours; an unknown
  // business id is still rejected by the appointments foreign key below.
  if (business?.booking_enabled === false) {
    return { error: "Bu işletme şu an online randevu/rezervasyon almıyor." };
  }
  const dayHours = getHoursForDate(getWorkingHours(business?.working_hours), input.date);
  const durationMinutes = service?.duration_minutes ?? SLOT_STEP_MINUTES;
  if (!isBookableTime(input.date, input.time, dayHours, durationMinutes)) {
    return { error: "Bu saat artık seçilemiyor, lütfen listeden başka bir saat seçin." };
  }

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

  // Tell the owner's phone(s) after the response is sent, so a slow push
  // service never delays or fails the customer's booking.
  if (business) {
    const kind = business.business_type === "barber" ? "randevu" : "rezervasyon";
    const details = [shortName(customerName), `${formatDayMonth(input.date)} ${input.time.slice(0, 5)}`, service?.name]
      .filter(Boolean)
      .join(" · ");
    after(async () => {
      const res = await sendPushToBusiness(input.businessId, {
        title: `${business.name}: Yeni ${kind}`,
        body: `${details}\nOnaylamak için dokun.`,
        url: `/dashboard/appointments?date=${input.date}`,
        tag: appointmentId,
        badge: "increment",
      });
      console.log("booking push", JSON.stringify(res));
    });
  }

  return { error: null, appointmentId };
}

/** "Ayşe Kaya Yılmaz" → "Ayşe K." — keeps lock-screen notifications discreet. */
function shortName(full: string): string {
  const parts = full.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] ?? "";
  return `${parts[0]} ${parts[parts.length - 1][0].toLocaleUpperCase("tr-TR")}.`;
}
