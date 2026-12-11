import { createClient } from "@/lib/supabase/server";
import { getCategories, getItems } from "@/lib/data/catalog";
import { getCatalogCoach } from "@/lib/data/catalog-coach";
import { getViewCounts } from "@/lib/data/engagement-counts";
import { openWeekdays } from "@/lib/data/interest";
import { nowInIstanbul } from "@/lib/working-hours";
import {
  resolvePeriod,
  summarizeBookings,
  summarizeEvents,
  type BookingRow,
  type BookingSummary,
  type EventCountRow,
  type EventSummary,
  type Period,
  type PeriodKey,
} from "@/lib/analytics/metrics";
import { runCheckup, type CheckupFinding } from "@/lib/analytics/checkup";
import type { CoachResult } from "@/lib/catalog-coach";
import type { Business } from "@/lib/types/database";

export type RankedEntry = { name: string; count: number };

export type AnalyticsReport = {
  period: Period;
  today: string;
  bookings: BookingSummary;
  prevBookings: BookingSummary;
  upcoming: number;
  /** Null until the 2026-12-11 SQL (visit tracking) is installed. */
  events: EventSummary | null;
  prevEvents: EventSummary | null;
  topCategories: RankedEntry[];
  leastBooked: RankedEntry[];
  viewedCategories: RankedEntry[];
  viewedItems: RankedEntry[];
  itemReactions: { name: string; likes: number; dislikes: number }[];
  likesTotal: number;
  prevLikesTotal: number;
  comments: { itemName: string; reaction: "like" | "dislike"; comment: string; createdAt: string }[];
  coach: CoachResult;
  findings: CheckupFinding[];
};

const ts = (date: string) => `${date}T00:00:00+03:00`;

type BookingWithService = BookingRow & {
  service_id: string | null;
  services_or_items: { name: string; categories: { name: string } | null } | null;
};

export async function getAnalyticsReport(business: Business, periodKey: PeriodKey): Promise<AnalyticsReport> {
  const supabase = await createClient();
  const now = nowInIstanbul();
  const period = resolvePeriod(periodKey, now.date);
  const bookingEnabled = business.booking_enabled !== false;

  const [bookingRes, eventRes, upcomingRes, staleRes, categories, items, views, reactionRes] = await Promise.all([
    supabase
      .from("appointments")
      .select("*, services_or_items(name, categories(name))")
      .eq("business_id", business.id)
      .gte("appointment_date", period.prevStart)
      .lt("appointment_date", period.end),
    supabase.rpc("page_event_counts", {
      p_business_id: business.id,
      p_from: ts(period.prevStart),
      p_to: ts(period.end),
    }),
    supabase
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .eq("business_id", business.id)
      .neq("status", "cancelled")
      .or(
        `appointment_date.gt.${now.date},and(appointment_date.eq.${now.date},appointment_time.gt.${String(Math.floor(now.minutes / 60)).padStart(2, "0")}:${String(now.minutes % 60).padStart(2, "0")})`
      ),
    supabase
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .eq("business_id", business.id)
      .eq("status", "pending")
      .gte("appointment_date", now.date)
      .lt("created_at", new Date(Date.now() - 12 * 3_600_000).toISOString()),
    getCategories(business.id),
    getItems(business.id),
    getViewCounts(business.id, ts(period.start), ts(period.end)),
    supabase
      .from("item_reactions")
      .select("item_id, reaction, comment, created_at")
      .eq("business_id", business.id)
      .gte("created_at", ts(period.prevStart))
      .lt("created_at", ts(period.end))
      .order("created_at", { ascending: false }),
  ]);

  const rows = (bookingRes.data ?? []) as unknown as BookingWithService[];
  const current = { start: period.start, end: period.end };
  const previous = { start: period.prevStart, end: period.prevEnd };
  const bookings = summarizeBookings(rows, current, now);
  const prevBookings = summarizeBookings(rows, previous, now);

  const eventRows = eventRes.error ? null : ((eventRes.data ?? []) as EventCountRow[]);
  const events = eventRows ? summarizeEvents(eventRows, current) : null;
  const prevEvents = eventRows ? summarizeEvents(eventRows, previous) : null;

  // Hizmet bazlı (sadece randevu alan işletmelerde müşteri hizmet seçiyor).
  const currentRows = rows.filter(
    (r) => r.appointment_date >= period.start && r.appointment_date < period.end && r.status !== "cancelled"
  );
  const categoryCounts = new Map<string, number>();
  const itemCounts = new Map<string, number>();
  for (const r of currentRows) {
    const cat = r.services_or_items?.categories?.name;
    if (cat) categoryCounts.set(cat, (categoryCounts.get(cat) ?? 0) + 1);
    if (r.service_id) itemCounts.set(r.service_id, (itemCounts.get(r.service_id) ?? 0) + 1);
  }
  const active = items.filter((i) => i.is_active);
  const hasServiceData = business.business_type === "barber";
  const rank = (m: Map<string, number>) =>
    [...m.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));

  const itemName = new Map(items.map((i) => [i.id, i.name]));
  const reactions = reactionRes.data ?? [];
  const startMs = Date.parse(ts(period.start));
  const endMs = Date.parse(ts(period.end));
  const inCurrent = (iso: string) => {
    const t = Date.parse(iso);
    return t >= startMs && t < endMs;
  };
  const likes = new Map<string, number>();
  const dislikes = new Map<string, number>();
  let likesTotal = 0;
  let prevLikesTotal = 0;
  const comments: AnalyticsReport["comments"] = [];
  for (const r of reactions) {
    const isCurrent = inCurrent(r.created_at);
    if (r.reaction === "like") {
      if (isCurrent) likesTotal += 1;
      else prevLikesTotal += 1;
    }
    if (!isCurrent) continue;
    const bucket = r.reaction === "like" ? likes : dislikes;
    bucket.set(r.item_id, (bucket.get(r.item_id) ?? 0) + 1);
    if (r.comment && comments.length < 20) {
      comments.push({
        itemName: itemName.get(r.item_id) ?? "Bilinmeyen ürün",
        reaction: r.reaction,
        comment: r.comment,
        createdAt: r.created_at,
      });
    }
  }

  const coach = await getCatalogCoach(business, categories, items);
  const open = openWeekdays(business);

  const findings = runCheckup({
    businessType: business.business_type,
    bookingEnabled,
    compareLabel: period.compareLabel,
    bookings,
    prevBookings,
    events,
    prevEvents,
    stalePending: staleRes.count ?? 0,
    closedWeekdays: [0, 1, 2, 3, 4, 5, 6].filter((d) => !open.includes(d)),
    catalogHighTasks: coach.tasks.filter((t) => t.severity === "high").length,
    catalogScore: coach.score,
    profile: {
      logo: Boolean(business.logo_url),
      address: Boolean(business.address || business.maps_url),
      instagram: Boolean(business.instagram_url),
      whatsapp: Boolean(business.whatsapp_number),
      about: Boolean(business.about_text),
    },
  });

  return {
    period,
    today: now.date,
    bookings,
    prevBookings,
    upcoming: upcomingRes.count ?? 0,
    events,
    prevEvents,
    topCategories: hasServiceData ? rank(categoryCounts).slice(0, 5) : [],
    leastBooked: hasServiceData
      ? active
          .map((i) => ({ name: i.name, count: itemCounts.get(i.id) ?? 0 }))
          .sort((a, b) => a.count - b.count)
          .slice(0, 3)
      : [],
    viewedCategories: categories
      .map((c) => ({ name: c.name, count: views.category[c.id] ?? 0 }))
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 6),
    viewedItems: active
      .map((i) => ({ name: i.name, count: views.item[i.id] ?? 0 }))
      .filter((i) => i.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 6),
    itemReactions: active
      .map((i) => ({ name: i.name, likes: likes.get(i.id) ?? 0, dislikes: dislikes.get(i.id) ?? 0 }))
      .filter((i) => i.likes > 0 || i.dislikes > 0)
      .sort((a, b) => b.likes - a.likes)
      .slice(0, 8),
    likesTotal,
    prevLikesTotal,
    comments,
    coach,
    findings,
  };
}
