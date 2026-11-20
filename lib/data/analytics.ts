import { createClient } from "@/lib/supabase/server";
import type { Business } from "@/lib/types/database";

export type BusinessAnalytics = {
  totalThisMonth: number;
  confirmedCount: number;
  cancelledCount: number;
  // Only meaningful for barber-type businesses — table reservations never
  // ask which menu item the customer wants (see AppointmentModal.tsx), so
  // service_id is always null for cafes and these would be empty/misleading.
  hasServiceData: boolean;
  topCategories: { name: string; count: number }[];
  leastBookedItems: { name: string; count: number }[];
  repeatCustomerCount: number;
  topTimeSlots: { hour: string; count: number }[];
};

type AppointmentRow = {
  status: string;
  customer_phone: string;
  appointment_time: string;
  service_id: string | null;
  services_or_items: { categories: { name: string } | null } | null;
};

export async function getBusinessAnalytics(business: Business): Promise<BusinessAnalytics> {
  const supabase = await createClient();
  const hasServiceData = business.business_type === "barber";

  const monthStart = new Date();
  monthStart.setDate(1);
  const monthStartIso = monthStart.toISOString().slice(0, 10);

  const [{ data }, { data: items }] = await Promise.all([
    supabase
      .from("appointments")
      .select("status, customer_phone, appointment_time, service_id, services_or_items(categories(name))")
      .eq("business_id", business.id)
      .gte("appointment_date", monthStartIso),
    hasServiceData
      ? supabase.from("services_or_items").select("id, name").eq("business_id", business.id).eq("is_active", true)
      : Promise.resolve({ data: null }),
  ]);

  const appointments = (data ?? []) as unknown as AppointmentRow[];

  const categoryCounts = new Map<string, number>();
  const itemCounts = new Map<string, number>();
  const phoneCounts = new Map<string, number>();
  const hourCounts = new Map<string, number>();

  for (const a of appointments) {
    if (hasServiceData) {
      const categoryName = a.services_or_items?.categories?.name;
      if (categoryName) {
        categoryCounts.set(categoryName, (categoryCounts.get(categoryName) ?? 0) + 1);
      }
      if (a.service_id) {
        itemCounts.set(a.service_id, (itemCounts.get(a.service_id) ?? 0) + 1);
      }
    }
    phoneCounts.set(a.customer_phone, (phoneCounts.get(a.customer_phone) ?? 0) + 1);
    const hour = `${a.appointment_time.slice(0, 2)}:00`;
    hourCounts.set(hour, (hourCounts.get(hour) ?? 0) + 1);
  }

  const topN = (counts: Map<string, number>, n: number) =>
    [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([key, count]) => ({ key, count }));

  // Starts from the full active catalog (not just appointments), so an
  // item with zero bookings this month — the most actionable case — still
  // shows up instead of silently being absent from the ranking.
  const leastBookedItems = (items ?? [])
    .map((item) => ({ name: item.name, count: itemCounts.get(item.id) ?? 0 }))
    .sort((a, b) => a.count - b.count)
    .slice(0, 3);

  return {
    totalThisMonth: appointments.length,
    confirmedCount: appointments.filter((a) => a.status === "confirmed").length,
    cancelledCount: appointments.filter((a) => a.status === "cancelled").length,
    hasServiceData,
    topCategories: topN(categoryCounts, 3).map(({ key, count }) => ({ name: key, count })),
    leastBookedItems,
    repeatCustomerCount: [...phoneCounts.values()].filter((c) => c > 1).length,
    topTimeSlots: topN(hourCounts, 3).map(({ key, count }) => ({ hour: key, count })),
  };
}
