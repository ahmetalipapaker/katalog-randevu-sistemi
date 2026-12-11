// Post ideas for the Paylaşım Stüdyosu, picked from the business's own data.
// Rule-based on purpose: free, instant and never invents a fact; the AI
// only writes the post once the owner picks one.

import { formatPrice } from "../utils";
import type { BusinessType } from "@/lib/types/database";

export const MONTHLY_POST_LIMIT = 40;

export type RewriteKind = "shorter" | "funnier" | "fresh";

export const GOALS = {
  new_customers: "Yeni müşteri çekmek",
  fill_quiet: "Boş saatleri doldurmak",
  promote_item: "Bir ürünü tanıtmak",
  thanks: "Teşekkür / duyuru",
} as const;
export type GoalKey = keyof typeof GOALS;

export const PLATFORMS = {
  instagram_post: "Instagram gönderisi",
  instagram_story: "Instagram Story",
  whatsapp_status: "WhatsApp durumu",
} as const;
export type PlatformKey = keyof typeof PLATFORMS;

export const TONES = {
  samimi: "Samimi",
  sik: "Şık",
  esprili: "Esprili",
} as const;
export type ToneKey = keyof typeof TONES;

export type PostIdea = {
  id: string;
  title: string;
  why: string;
  itemId?: string;
  goal: GoalKey;
  campaign?: string;
};

export type IdeaItem = {
  id: string;
  name: string;
  price: number;
  sale_price?: number | null;
  is_featured?: boolean | null;
  image_url: string | null;
  created_at: string;
};

export type IdeaInput = {
  businessType: BusinessType;
  items: IdeaItem[];
  likes: Record<string, number>;
  itemViews: Record<string, number>;
  /** Non-cancelled bookings per weekday (0 = Pazar) over the last 8 weeks, or null without bookings. */
  bookingsByWeekday: number[] | null;
  /** Days the business is open (0 = Pazar). */
  openWeekdays: number[];
  today: string;
};

export const WEEKDAY_NAMES = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

const MAX_IDEAS = 4;
const NEW_ITEM_DAYS = 14;

function daysBetween(fromIso: string, toDate: string): number {
  return Math.floor((Date.parse(`${toDate}T12:00:00Z`) - Date.parse(fromIso)) / 86_400_000);
}

export function buildPostIdeas(input: IdeaInput): PostIdea[] {
  const noun = input.businessType === "barber" ? "hizmet" : "ürün";
  const ideas: PostIdea[] = [];
  const used = new Set<string>();
  const add = (idea: PostIdea) => {
    if (idea.itemId && used.has(idea.itemId)) return;
    if (idea.itemId) used.add(idea.itemId);
    ideas.push(idea);
  };

  const onSale = input.items.filter((i) => i.sale_price != null && i.sale_price < i.price);
  for (const item of onSale.slice(0, 1)) {
    add({
      id: `sale-${item.id}`,
      title: `Kampanyanı duyur: ${item.name}`,
      why: `${formatPrice(item.price)} yerine ${formatPrice(item.sale_price!)}. Kampanyayı bilmeyen müşteri gelmez.`,
      itemId: item.id,
      goal: "new_customers",
      campaign: `${item.name} ${formatPrice(item.price)} yerine ${formatPrice(item.sale_price!)}`,
    });
  }

  const quietDay = findQuietDay(input.bookingsByWeekday, input.openWeekdays);
  if (quietDay !== null) {
    add({
      id: `quiet-${quietDay}`,
      title: `${WEEKDAY_NAMES[quietDay]} günlerini canlandır`,
      why: `Son 8 haftada en sakin açık günün ${WEEKDAY_NAMES[quietDay]}. O güne özel küçük bir fırsat boş saatleri doldurur.`,
      goal: "fill_quiet",
    });
  }

  const mostLiked = [...input.items]
    .filter((i) => (input.likes[i.id] ?? 0) >= 2)
    .sort((a, b) => (input.likes[b.id] ?? 0) - (input.likes[a.id] ?? 0))[0];
  if (mostLiked) {
    add({
      id: `liked-${mostLiked.id}`,
      title: `Müşterilerin favorisi: ${mostLiked.name}`,
      why: `${input.likes[mostLiked.id]} kişi beğendi. Sevilen bir ${noun}ü göstermek yeni müşteriye güven verir.`,
      itemId: mostLiked.id,
      goal: "promote_item",
    });
  }

  const mostViewed = [...input.items]
    .filter((i) => !used.has(i.id) && (input.itemViews[i.id] ?? 0) >= 5)
    .sort((a, b) => (input.itemViews[b.id] ?? 0) - (input.itemViews[a.id] ?? 0))[0];
  if (mostViewed) {
    add({
      id: `viewed-${mostViewed.id}`,
      title: `Çok merak edilen: ${mostViewed.name}`,
      why: `Son 30 günde ${input.itemViews[mostViewed.id]} kez açıldı. İlgi var, bir paylaşımla gelmeye ikna et.`,
      itemId: mostViewed.id,
      goal: "promote_item",
    });
  }

  const newest = [...input.items]
    .filter((i) => !used.has(i.id) && daysBetween(i.created_at, input.today) <= NEW_ITEM_DAYS)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  if (newest) {
    add({
      id: `new-${newest.id}`,
      title: `Yeni ${noun}: ${newest.name}`,
      why: `Son iki haftada ekledin. Yeniliği duyurmak müdavimleri tekrar getirir.`,
      itemId: newest.id,
      goal: "promote_item",
    });
  }

  for (const item of input.items.filter((i) => i.is_featured === true)) {
    if (ideas.length >= MAX_IDEAS) break;
    add({
      id: `featured-${item.id}`,
      title: `Öne çıkardığın ${item.name}`,
      why: `Bunu ⭐ ile öne çıkarmışsın; sosyal medyada da göster.`,
      itemId: item.id,
      goal: "promote_item",
    });
  }

  if (ideas.length < 2) {
    add({
      id: "menu",
      title: input.businessType === "barber" ? "Hizmetlerini ve fiyatlarını tanıt" : "Menünü tanıt",
      why: "Dijital sayfanın linkini paylaşmak, seni bilmeyenlerin bir dokunuşla her şeyi görmesini sağlar.",
      goal: "new_customers",
    });
  }
  if (ideas.length < 3) {
    add({
      id: "thanks",
      title: "Müşterilerine teşekkür et",
      why: "Samimi bir teşekkür paylaşımı müdavimleri mutlu eder ve hesabını canlı tutar.",
      goal: "thanks",
    });
  }

  return ideas.slice(0, MAX_IDEAS);
}

/** The open weekday with clearly fewer bookings than average (needs some data). */
export function findQuietDay(byWeekday: number[] | null, openWeekdays: number[]): number | null {
  if (!byWeekday || openWeekdays.length < 3) return null;
  const total = openWeekdays.reduce((sum, d) => sum + (byWeekday[d] ?? 0), 0);
  if (total < 14) return null;
  const average = total / openWeekdays.length;
  const quietest = [...openWeekdays].sort((a, b) => (byWeekday[a] ?? 0) - (byWeekday[b] ?? 0))[0];
  return (byWeekday[quietest] ?? 0) <= average * 0.6 ? quietest : null;
}
