import { createClient } from "@/lib/supabase/server";
import { getItems } from "@/lib/data/catalog";
import { daysAgoIso, getReactionCounts, getViewCounts } from "@/lib/data/engagement-counts";
import { getBookingsByWeekday, getInterestGrid, openWeekdays } from "@/lib/data/interest";
import { istanbulMonthStart } from "@/lib/data/analytics";
import { buildPostIdeas, type PostIdea, type ToneKey, TONES } from "@/lib/social/ideas";
import { suggestPostTime } from "@/lib/social/best-time";
import { instagramHandle } from "@/lib/social/post-image";
import { nowInIstanbul } from "@/lib/working-hours";
import type { Business } from "@/lib/types/database";
import type { ImageMakerBrand, ImageMakerItem } from "@/components/social/PostImageMaker";

export type StudioHistoryEntry = {
  id: string;
  topic: string;
  platform: string | null;
  caption: string;
  hashtags: string[];
  createdAt: string;
};

export type StudioData = {
  ideas: PostIdea[];
  items: ImageMakerItem[];
  brand: ImageMakerBrand;
  history: StudioHistoryEntry[];
  used: number;
  bestTime: string;
  defaultTone: ToneKey;
};

export async function getStudioData(business: Business): Promise<StudioData> {
  const supabase = await createClient();
  const [allItems, views, reactions, byWeekday, grid, historyRes, countRes] = await Promise.all([
    getItems(business.id),
    getViewCounts(business.id, daysAgoIso(30), new Date().toISOString()),
    getReactionCounts(business.id, daysAgoIso(90)),
    business.booking_enabled === false ? Promise.resolve(null) : getBookingsByWeekday(business.id),
    getInterestGrid(business.id),
    supabase
      .from("social_posts")
      .select("id, topic, answers, variants, created_at")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("social_posts")
      .select("id", { count: "exact", head: true })
      .eq("business_id", business.id)
      .gte("created_at", istanbulMonthStart().timestamp),
  ]);
  const items = allItems.filter((i) => i.is_active);

  const ideas = buildPostIdeas({
    businessType: business.business_type,
    items,
    likes: reactions.likes,
    itemViews: views.item,
    bookingsByWeekday: byWeekday,
    openWeekdays: openWeekdays(business),
    today: nowInIstanbul().date,
  });

  const history: StudioHistoryEntry[] = (historyRes.data ?? []).map((row) => {
    const first = Array.isArray(row.variants) ? (row.variants[0] as { caption?: string; hashtags?: string[] }) : undefined;
    return {
      id: row.id,
      topic: row.topic,
      platform: (row.answers as Record<string, string> | null)?.platform ?? null,
      caption: first?.caption ?? "",
      hashtags: first?.hashtags ?? [],
      createdAt: row.created_at,
    };
  });

  const tone = business.social_tone && business.social_tone in TONES ? (business.social_tone as ToneKey) : "samimi";

  return {
    ideas,
    items: items.map((i) => ({
      id: i.id,
      name: i.name,
      imageUrl: i.image_url,
      price: i.price === null ? null : Number(i.price),
      salePrice: i.sale_price === null || i.sale_price === undefined ? null : Number(i.sale_price),
      featured: i.is_featured === true,
    })),
    brand: {
      name: business.name,
      logoUrl: business.logo_url,
      themeColor: business.theme_color,
      slug: business.slug,
      instagram: instagramHandle(business.instagram_url),
      hasWhatsapp: Boolean(business.whatsapp_number?.trim()),
      bookingEnabled: business.booking_enabled !== false,
      isBarber: business.business_type === "barber",
    },
    history,
    used: countRes.count ?? 0,
    bestTime: suggestPostTime(grid, business.business_type),
    defaultTone: tone,
  };
}
