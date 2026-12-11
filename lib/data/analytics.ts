import { createClient } from "@/lib/supabase/server";
import type { Business } from "@/lib/types/database";
import { nowInIstanbul } from "@/lib/working-hours";

// Months start at midnight Istanbul time, not at the server's UTC midnight.
export function istanbulMonthStart(): { date: string; timestamp: string } {
  const date = `${nowInIstanbul().date.slice(0, 8)}01`;
  return { date, timestamp: `${date}T00:00:00+03:00` };
}

export type BusinessAnalytics = {
  totalThisMonth: number;
  // Bookings later this month that haven't happened yet; not part of totalThisMonth.
  upcomingThisMonth: number;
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
  appointment_date: string;
  appointment_time: string;
  service_id: string | null;
  services_or_items: { categories: { name: string } | null } | null;
};

export async function getBusinessAnalytics(business: Business): Promise<BusinessAnalytics> {
  const supabase = await createClient();
  const hasServiceData = business.business_type === "barber";

  const monthStartIso = istanbulMonthStart().date;
  const now = nowInIstanbul();

  const [{ data }, { data: items }] = await Promise.all([
    supabase
      .from("appointments")
      .select("status, customer_phone, appointment_date, appointment_time, service_id, services_or_items(categories(name))")
      .eq("business_id", business.id)
      .gte("appointment_date", monthStartIso),
    hasServiceData
      ? supabase.from("services_or_items").select("id, name").eq("business_id", business.id).eq("is_active", true)
      : Promise.resolve({ data: null }),
  ]);

  const all = (data ?? []) as unknown as AppointmentRow[];
  const hasHappened = (a: AppointmentRow) =>
    a.appointment_date < now.date ||
    (a.appointment_date === now.date &&
      Number(a.appointment_time.slice(0, 2)) * 60 + Number(a.appointment_time.slice(3, 5)) <= now.minutes);
  const appointments = all.filter(hasHappened);
  const upcomingThisMonth = all.filter((a) => !hasHappened(a) && a.status !== "cancelled").length;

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
    upcomingThisMonth,
    confirmedCount: appointments.filter((a) => a.status === "confirmed").length,
    cancelledCount: appointments.filter((a) => a.status === "cancelled").length,
    hasServiceData,
    topCategories: topN(categoryCounts, 3).map(({ key, count }) => ({ name: key, count })),
    leastBookedItems,
    repeatCustomerCount: [...phoneCounts.values()].filter((c) => c > 1).length,
    topTimeSlots: topN(hourCounts, 3).map(({ key, count }) => ({ hour: key, count })),
  };
}

export type EngagementStats = {
  // Built from passive taps on the public page (a category tile, an
  // item's photo) — works for every business type, unlike topCategories
  // above, since it doesn't depend on booking a service at all.
  mostViewedCategories: { name: string; count: number }[];
  leastViewedCategories: { name: string; count: number }[];
  mostViewedItems: { name: string; count: number }[];
  leastViewedItems: { name: string; count: number }[];
  itemReactions: { name: string; likes: number; dislikes: number }[];
  recentComments: { itemName: string; reaction: "like" | "dislike"; comment: string; createdAt: string }[];
};

export async function getEngagementStats(business: Business): Promise<EngagementStats> {
  const supabase = await createClient();

  const monthStartIso = istanbulMonthStart().timestamp;

  const [{ data: categories }, { data: items }, { data: views }, { data: reactions }] = await Promise.all([
    supabase.from("categories").select("id, name").eq("business_id", business.id),
    supabase.from("services_or_items").select("id, name").eq("business_id", business.id).eq("is_active", true),
    supabase
      .from("content_views")
      .select("target_type, target_id")
      .eq("business_id", business.id)
      .gte("viewed_at", monthStartIso),
    supabase
      .from("item_reactions")
      .select("item_id, reaction, comment, created_at")
      .eq("business_id", business.id)
      .gte("created_at", monthStartIso)
      .order("created_at", { ascending: false }),
  ]);

  const itemNameById = new Map((items ?? []).map((i) => [i.id, i.name]));

  const categoryViewCounts = new Map<string, number>();
  const itemViewCounts = new Map<string, number>();

  for (const v of views ?? []) {
    if (!v.target_id) continue;
    const target = v.target_type === "category" ? categoryViewCounts : itemViewCounts;
    target.set(v.target_id, (target.get(v.target_id) ?? 0) + 1);
  }

  const categoryList = (categories ?? []).map((c) => ({ name: c.name, count: categoryViewCounts.get(c.id) ?? 0 }));
  const itemViewList = (items ?? []).map((i) => ({ name: i.name, count: itemViewCounts.get(i.id) ?? 0 }));

  const topN = <T extends { count: number }>(list: T[], n: number, dir: "asc" | "desc") =>
    [...list].sort((a, b) => (dir === "desc" ? b.count - a.count : a.count - b.count)).slice(0, n);

  const likeCounts = new Map<string, number>();
  const dislikeCounts = new Map<string, number>();
  const recentComments: EngagementStats["recentComments"] = [];

  for (const r of reactions ?? []) {
    const counts = r.reaction === "like" ? likeCounts : dislikeCounts;
    counts.set(r.item_id, (counts.get(r.item_id) ?? 0) + 1);

    if (r.comment && recentComments.length < 10) {
      recentComments.push({
        itemName: itemNameById.get(r.item_id) ?? "Bilinmeyen ürün",
        reaction: r.reaction,
        comment: r.comment,
        createdAt: r.created_at,
      });
    }
  }

  const itemReactions = (items ?? [])
    .map((i) => ({ name: i.name, likes: likeCounts.get(i.id) ?? 0, dislikes: dislikeCounts.get(i.id) ?? 0 }))
    .filter((i) => i.likes > 0 || i.dislikes > 0)
    .sort((a, b) => b.likes - a.likes);

  return {
    mostViewedCategories: topN(categoryList, 3, "desc"),
    leastViewedCategories: topN(categoryList, 3, "asc"),
    mostViewedItems: topN(itemViewList, 3, "desc"),
    leastViewedItems: topN(itemViewList, 3, "asc"),
    itemReactions,
    recentComments,
  };
}
