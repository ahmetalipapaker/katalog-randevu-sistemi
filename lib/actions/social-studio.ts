"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { Type, type Schema } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import { getCurrentBusiness } from "@/lib/data/business";
import { getItems } from "@/lib/data/catalog";
import { generateJson } from "@/lib/ai/gemini";
import { formatPrice } from "@/lib/utils";
import { GOALS, MONTHLY_POST_LIMIT, PLATFORMS, TONES, type GoalKey, type PlatformKey, type RewriteKind, type ToneKey } from "@/lib/social/ideas";
import { istanbulMonthStart } from "@/lib/data/analytics";
import { getCatalogLabel } from "@/lib/business-categories";

export type PostVariant = { caption: string; hashtags: string[]; storyText: string };

export type StudioRequest = {
  topic: string;
  itemId?: string | null;
  goal: GoalKey;
  campaign: string;
  platform: PlatformKey;
  tone: ToneKey;
  extra?: string;
};

export type StudioResult = { variants: PostVariant[]; photoTip: string; link: string; used: number };

const VARIANTS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    variants: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          caption: { type: Type.STRING, description: "Paylaşım metni" },
          hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
          story_text: { type: Type.STRING, description: "Story üstüne büyük yazılacak 3-7 kelimelik metin" },
        },
        required: ["caption", "hashtags", "story_text"],
      },
    },
    photo_tip: { type: Type.STRING, description: "Hangi fotoğrafı nasıl çekmeli/kullanmalı, tek cümle" },
  },
  required: ["variants", "photo_tip"],
};

const SINGLE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    caption: { type: Type.STRING },
    hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
    story_text: { type: Type.STRING },
  },
  required: ["caption", "hashtags", "story_text"],
};

const PLATFORM_RULES: Record<PlatformKey, string> = {
  instagram_post:
    "Instagram gönderisi: 3-6 kısa cümle, ilk cümle dikkat çekici olsun. Instagram açıklamasında link tıklanmaz; sonda 'Menü/randevu linki profilde' gibi yönlendir. 5-8 hashtag: yerel (semt/şehir), sektör ve ürün karışık.",
  instagram_story:
    "Instagram Story: caption 1-2 cümle, story_text çok kısa ve vurucu. Link çıkartması (sticker) eklemesini hatırlat. En fazla 3 hashtag.",
  whatsapp_status:
    "WhatsApp durumu: 1-3 kısa cümle, linki metnin sonuna aynen yaz (WhatsApp'ta tıklanır). Hashtag kullanma (boş liste ver).",
};

const TONE_RULES: Record<ToneKey, string> = {
  samimi: "Samimi, sıcak, mahalle esnafı gibi; 'sen' diye hitap et.",
  sik: "Şık ve zarif; abartısız, kaliteli bir marka dili.",
  esprili: "Esprili ve eğlenceli; hafif kelime oyunu olabilir ama ucuz şaka olmasın.",
};

async function publicLink(slug: string, platform: PlatformKey): Promise<string> {
  const headersList = await headers();
  const host = headersList.get("host") ?? "katalog-randevu-sistemi.vercel.app";
  const protocol = host.startsWith("localhost") ? "http" : "https";
  const source = platform === "whatsapp_status" ? "whatsapp" : "instagram";
  return `${protocol}://${host}/${slug}?k=${source}`;
}

type Gate =
  | { error: string }
  | {
      business: NonNullable<Awaited<ReturnType<typeof getCurrentBusiness>>>;
      supabase: Awaited<ReturnType<typeof createClient>>;
      used: number;
      canSave: boolean;
    };

async function gate(): Promise<Gate> {
  const business = await getCurrentBusiness();
  if (!business) return { error: "İşletme bulunamadı." };
  if (business.plan !== "pro") return { error: "Paylaşım Stüdyosu Pro plana özel." };

  const supabase = await createClient();
  const { count, error } = await supabase
    .from("social_posts")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .gte("created_at", istanbulMonthStart().timestamp);
  // 42P01 = table missing (2026-12-11 SQL not run): generate, but don't save.
  const canSave = !error;
  if (error && error.code !== "42P01") console.error("social_posts count", error);
  const used = count ?? 0;
  if (used >= MONTHLY_POST_LIMIT) {
    return { error: `Bu ayki ${MONTHLY_POST_LIMIT} paylaşım hakkını kullandın. Ay başında yenilenir.` };
  }
  return { business, supabase, used, canSave };
}

function cleanVariant(raw: { caption?: string; hashtags?: string[]; story_text?: string }): PostVariant {
  return {
    caption: (raw.caption ?? "").trim(),
    hashtags: (raw.hashtags ?? [])
      .map((h) => h.trim().replace(/^#*/, "#").replace(/\s+/g, ""))
      .filter((h) => h.length > 1)
      .slice(0, 8),
    storyText: (raw.story_text ?? "").trim(),
  };
}

export async function generatePosts(req: StudioRequest): Promise<StudioResult | { error: string }> {
  const g = await gate();
  if ("error" in g) return g;
  const { business, supabase } = g;

  const topic = req.topic.trim().slice(0, 300);
  if (!topic) return { error: "Ne paylaşmak istediğini yaz ya da bir fikir seç." };
  if (!(req.goal in GOALS) || !(req.platform in PLATFORMS) || !(req.tone in TONES)) {
    return { error: "Seçimlerden biri geçersiz, sayfayı yenileyip tekrar dene." };
  }

  const items = await getItems(business.id);
  const item = req.itemId ? items.find((i) => i.id === req.itemId) : undefined;
  const link = await publicLink(business.slug, req.platform);
  const activeNames = items.filter((i) => i.is_active).slice(0, 25).map((i) => i.name);

  const itemLine = item
    ? `Ürün: ${item.name}, fiyat ${formatPrice(item.price)}${
        item.sale_price != null && item.sale_price < item.price ? `, kampanya fiyatı ${formatPrice(item.sale_price)}` : ""
      }${item.description ? `, açıklama: ${item.description}` : ""}`
    : "";

  const prompt = `Sen Türkiye'deki küçük işletmeler için sosyal medya metin yazarısın. Kopyala-yapıştır hazır, gerçekçi ve satış getiren paylaşımlar yazarsın.

İşletme: "${business.name}" (${business.category || (business.business_type === "barber" ? "kuaför/güzellik" : "kafe/restoran")})
${business.address ? `Adres: ${business.address}` : ""}
Sayfadaki bölüm adı: ${getCatalogLabel(business)}
${business.booking_enabled === false ? "Bu işletme online randevu/rezervasyon almıyor; 'gel, uğra, menüye bak' de." : business.business_type === "barber" ? "Online randevu alınabiliyor." : "Online masa rezervasyonu yapılabiliyor."}
Katalogdan örnekler: ${activeNames.join(", ")}

Paylaşım konusu: ${topic}
${itemLine}
Amaç: ${GOALS[req.goal]}
Kampanya: ${req.campaign.trim() || "yok (kampanya uydurma)"}
${req.extra?.trim() ? `İşletmenin notu: ${req.extra.trim().slice(0, 300)}` : ""}
Ton: ${TONE_RULES[req.tone]}
Platform kuralı: ${PLATFORM_RULES[req.platform]}
Sayfa linki: ${link}

Kurallar:
- Birbirinden belirgin farklı 3 versiyon yaz (biri soru/merak ile, biri doğrudan fayda ile, biri hikâye/duygu ile açılsın).
- Sadece verilen bilgileri kullan; fiyat, indirim, tarih, ürün uydurma.
- 1-3 uygun emoji, abartma. Somut bir çağrıyla bitir (uğra, dene, ayırt, randevu al, linke dokun).
- Türkçe yazım kurallarına dikkat et.
- photo_tip: bu paylaşım için hangi fotoğraf/video kullanılmalı, tek pratik cümle.`;

  let raw: { variants: { caption: string; hashtags: string[]; story_text: string }[]; photo_tip: string };
  try {
    raw = await generateJson(prompt, VARIANTS_SCHEMA, 0.9);
  } catch (err) {
    console.error("social studio error", err);
    return { error: "İçerik hazırlanamadı, biraz sonra tekrar dene." };
  }
  const variants = (raw.variants ?? []).map(cleanVariant).filter((v) => v.caption).slice(0, 3);
  if (variants.length === 0) return { error: "İçerik hazırlanamadı, tekrar dene." };

  if (g.canSave) {
    await supabase.from("social_posts").insert({
      business_id: business.id,
      topic,
      answers: {
        goal: req.goal,
        platform: req.platform,
        tone: req.tone,
        campaign: req.campaign.trim(),
        ...(item ? { item: item.name } : {}),
      },
      variants,
    });
  }
  if (business.social_tone !== req.tone) {
    await supabase.from("businesses").update({ social_tone: req.tone }).eq("id", business.id);
  }
  revalidatePath("/dashboard/paylasim");

  return { variants, photoTip: (raw.photo_tip ?? "").trim(), link, used: g.used + 1 };
}

const REWRITE_RULES: Record<RewriteKind, string> = {
  shorter: "Metni en fazla 2 kısa cümleye indir (önceki metnin yarısından kısa olsun); aynı mesaj, daha vurucu. Hashtag sayısını da azalt.",
  funnier: "Aynı mesajı daha esprili ve eğlenceli yaz.",
  fresh: "Aynı konu için tamamen farklı bir açılış ve kurguyla yeniden yaz.",
};

export async function rewriteVariant(
  variant: PostVariant,
  kind: RewriteKind,
  platform: PlatformKey,
  tone: ToneKey
): Promise<{ variant: PostVariant; used: number } | { error: string }> {
  const g = await gate();
  if ("error" in g) return g;
  if (!(kind in REWRITE_RULES) || !(platform in PLATFORMS) || !(tone in TONES)) return { error: "Geçersiz seçim." };

  const prompt = `Aşağıdaki sosyal medya paylaşımını yeniden yaz. ${REWRITE_RULES[kind]}
Ton: ${TONE_RULES[tone]}
Platform kuralı: ${PLATFORM_RULES[platform]}
Metindeki fiyat, link ve bilgileri koru; yeni bilgi uydurma. Türkçe yaz.

Metin:
${variant.caption.slice(0, 1500)}
Hashtagler: ${variant.hashtags.join(" ")}
Story metni: ${variant.storyText}`;

  let raw: { caption: string; hashtags: string[]; story_text: string };
  try {
    raw = await generateJson(prompt, SINGLE_SCHEMA, 0.9);
  } catch (err) {
    console.error("social rewrite error", err);
    return { error: "Yeniden yazılamadı, biraz sonra tekrar dene." };
  }
  const next = cleanVariant(raw);
  if (!next.caption) return { error: "Yeniden yazılamadı, tekrar dene." };

  if (g.canSave) {
    await g.supabase.from("social_posts").insert({
      business_id: g.business.id,
      topic: `Yeniden yazım (${kind === "shorter" ? "daha kısa" : kind === "funnier" ? "daha esprili" : "yeni versiyon"})`,
      answers: { platform, tone },
      variants: [next],
    });
  }
  return { variant: next, used: g.used + 1 };
}
