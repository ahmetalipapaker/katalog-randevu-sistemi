import { createClient } from "@/lib/supabase/server";
import type { AppointmentStatus, Business, Category, ServiceOrItem, Staff } from "@/lib/types/database";

const CANCELLATION_CUTOFF_HOURS = 24;

export interface AppointmentForCancellation {
  id: string;
  businessName: string;
  serviceName: string | null;
  appointmentDate: string;
  appointmentTime: string;
  status: AppointmentStatus;
  canCancel: boolean;
}

export async function getBusinessBySlug(slug: string): Promise<Business | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("businesses").select("*").eq("slug", slug).maybeSingle();
  return data;
}

export async function getPublicCatalog(
  businessId: string
): Promise<{ categories: Category[]; items: ServiceOrItem[] }> {
  const supabase = await createClient();
  const [{ data: categories }, { data: orderedItems, error: itemsError }] = await Promise.all([
    supabase
      .from("categories")
      .select("*")
      .eq("business_id", businessId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("services_or_items")
      .select("*")
      .eq("business_id", businessId)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true }),
  ]);

  let items = orderedItems;
  // 42703 = column missing: the 2026-12-11 SQL hasn't been run yet.
  if (itemsError?.code === "42703") {
    const { data: fallback } = await supabase
      .from("services_or_items")
      .select("*")
      .eq("business_id", businessId)
      .eq("is_active", true)
      .order("created_at", { ascending: true });
    items = fallback;
  }

  return { categories: categories ?? [], items: items ?? [] };
}

export async function getPublicLikeCounts(businessId: string): Promise<Record<string, number>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("item_like_counts")
    .select("item_id, like_count")
    .eq("business_id", businessId);

  return Object.fromEntries((data ?? []).map((row) => [row.item_id, row.like_count]));
}

export async function getPublicStaff(businessId: string): Promise<Staff[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("staff")
    .select("*")
    .eq("business_id", businessId)
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  return data ?? [];
}

export async function getAppointmentForCancellation(id: string): Promise<AppointmentForCancellation | null> {
  const supabase = await createClient();
  const { data: appointment } = await supabase
    .from("appointment_availability")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!appointment) return null;

  const { data: business } = await supabase
    .from("businesses")
    .select("name")
    .eq("id", appointment.business_id)
    .maybeSingle();

  let serviceName: string | null = null;
  if (appointment.service_id) {
    const { data: service } = await supabase
      .from("services_or_items")
      .select("name")
      .eq("id", appointment.service_id)
      .maybeSingle();
    serviceName = service?.name ?? null;
  }

  const appointmentDateTime = new Date(`${appointment.appointment_date}T${appointment.appointment_time}`);
  const hoursUntil = (appointmentDateTime.getTime() - Date.now()) / (1000 * 60 * 60);

  return {
    id: appointment.id,
    businessName: business?.name ?? "İşletme",
    serviceName,
    appointmentDate: appointment.appointment_date,
    appointmentTime: appointment.appointment_time,
    status: appointment.status,
    canCancel: appointment.status !== "cancelled" && hoursUntil > CANCELLATION_CUTOFF_HOURS,
  };
}
