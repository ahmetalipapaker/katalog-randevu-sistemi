import { createClient } from "@/lib/supabase/server";

export type BusinessAnalytics = {
  totalThisMonth: number;
  confirmedCount: number;
  cancelledCount: number;
  topCategories: { name: string; count: number }[];
  repeatCustomerCount: number;
  topTimeSlots: { hour: string; count: number }[];
};

type AppointmentRow = {
  status: string;
  customer_phone: string;
  appointment_time: string;
  services_or_items: { categories: { name: string } | null } | null;
};

export async function getBusinessAnalytics(businessId: string): Promise<BusinessAnalytics> {
  const supabase = await createClient();

  const monthStart = new Date();
  monthStart.setDate(1);
  const monthStartIso = monthStart.toISOString().slice(0, 10);

  const { data } = await supabase
    .from("appointments")
    .select("status, customer_phone, appointment_time, services_or_items(categories(name))")
    .eq("business_id", businessId)
    .gte("appointment_date", monthStartIso);

  const appointments = (data ?? []) as unknown as AppointmentRow[];

  const categoryCounts = new Map<string, number>();
  const phoneCounts = new Map<string, number>();
  const hourCounts = new Map<string, number>();

  for (const a of appointments) {
    const categoryName = a.services_or_items?.categories?.name;
    if (categoryName) {
      categoryCounts.set(categoryName, (categoryCounts.get(categoryName) ?? 0) + 1);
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

  return {
    totalThisMonth: appointments.length,
    confirmedCount: appointments.filter((a) => a.status === "confirmed").length,
    cancelledCount: appointments.filter((a) => a.status === "cancelled").length,
    topCategories: topN(categoryCounts, 3).map(({ key, count }) => ({ name: key, count })),
    repeatCustomerCount: [...phoneCounts.values()].filter((c) => c > 1).length,
    topTimeSlots: topN(hourCounts, 3).map(({ key, count }) => ({ hour: key, count })),
  };
}
