"use server";

import { revalidatePath } from "next/cache";
import { Type, type Schema } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import { getCurrentBusiness } from "@/lib/data/business";
import { getCategories, getItems } from "@/lib/data/catalog";
import { daysAgoIso, getReactionCounts, getViewCounts } from "@/lib/data/engagement-counts";
import { getDailyMessageLimit } from "@/lib/ai/catalog-assistant";
import { generateJson } from "@/lib/ai/gemini";

export type LayoutProposal = {
  categoryOrder: { id: string; name: string }[];
  featured: { id: string; name: string }[];
  previousFeatured: { id: string; name: string }[];
  notes: string[];
};

const SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    category_order: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Tüm kategori id'leri, önerilen sırayla" },
    featured_item_ids: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Öne çıkarılacak 3-5 ürün id'si" },
    notes: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Her değişikliğin kısa Türkçe gerekçesi, en fazla 4 madde" },
  },
  required: ["category_order", "featured_item_ids", "notes"],
};

/** Asks the AI for a better category order and featured set. Changes nothing until applied. */
export async function proposeCatalogLayout(): Promise<{ proposal: LayoutProposal } | { error: string }> {
  const business = await getCurrentBusiness();
  if (!business) return { error: "İşletme bulunamadı." };

  const supabase = await createClient();
  const limit = getDailyMessageLimit(business.plan);
  const { data: allowed, error: usageError } = await supabase.rpc("increment_ai_usage", {
    p_business_id: business.id,
    p_daily_limit: limit,
  });
  if (usageError) return { error: "Yapay zekâya ulaşılamadı, biraz sonra tekrar dene." };
  if (!allowed) return { error: `Bugünkü AI kullanım limitine ulaştın (${limit}/gün). Yarın tekrar dene.` };

  const [categories, allItems, views, reactions] = await Promise.all([
    getCategories(business.id),
    getItems(business.id),
    getViewCounts(business.id, daysAgoIso(30), new Date().toISOString()),
    getReactionCounts(business.id, daysAgoIso(90)),
  ]);
  const items = allItems.filter((i) => i.is_active);
  if (categories.length === 0 && items.length === 0) return { error: "Önce kataloğuna birkaç ürün ekle." };

  const catalog = {
    categories: categories.map((c, i) => ({
      id: c.id,
      name: c.name,
      current_position: i + 1,
      item_count: items.filter((it) => it.category_id === c.id).length,
      views_30d: views.category[c.id] ?? 0,
    })),
    items: items.map((i) => ({
      id: i.id,
      name: i.name,
      category: categories.find((c) => c.id === i.category_id)?.name ?? "Kategorisiz",
      price: i.price,
      sale_price: i.sale_price ?? null,
      has_photo: Boolean(i.image_url),
      featured_now: i.is_featured === true,
      views_30d: views.item[i.id] ?? 0,
      likes: reactions.likes[i.id] ?? 0,
      dislikes: reactions.dislikes[i.id] ?? 0,
    })),
  };

  const prompt = `Sen bir ${business.business_type === "barber" ? "kuaför/güzellik salonu" : "kafe/restoran"} için dijital menü düzeni danışmanısın. İşletme: "${business.name}".

Görev: müşteri sayfasındaki kategori sırasını ve "Öne Çıkanlar" şeridine konacak 3-5 ürünü öner.

İlkeler:
- En çok ilgi gören (views_30d) ve işletmenin ana ürünlerini içeren kategoriler üstte olsun; tatlı/ekstra gibi tamamlayıcılar sonra gelsin.
- Öne çıkanlar: beğenisi/ilgisi yüksek, fotoğraflı, kampanyalı ya da işletmenin imza ürünü gibi duranları seç. Fotoğrafsızları mümkünse seçme.
- Veri azsa sektör mantığına göre karar ver.
- Değişiklik gerekmiyorsa mevcut sırayı koru.
- Sadece verilen id'leri kullan. category_order tüm kategori id'lerini içermeli.
- notes: işletme sahibine sade Türkçe, rakamlara dayanan kısa gerekçeler.

Katalog (JSON):
${JSON.stringify(catalog)}`;

  let raw: { category_order: string[]; featured_item_ids: string[]; notes: string[] };
  try {
    raw = await generateJson(prompt, SCHEMA, 0.4);
  } catch (err) {
    console.error("layout proposal error", err);
    return { error: "Öneri hazırlanamadı, biraz sonra tekrar dene." };
  }

  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const seen = new Set<string>();
  const order = raw.category_order.filter((id) => categoryById.has(id) && !seen.has(id) && seen.add(id));
  for (const c of categories) if (!seen.has(c.id)) order.push(c.id);

  const itemById = new Map(items.map((i) => [i.id, i]));
  const featured = [...new Set(raw.featured_item_ids)].filter((id) => itemById.has(id)).slice(0, 5);

  return {
    proposal: {
      categoryOrder: order.map((id) => ({ id, name: categoryById.get(id)!.name })),
      featured: featured.map((id) => ({ id, name: itemById.get(id)!.name })),
      previousFeatured: items.filter((i) => i.is_featured === true).map((i) => ({ id: i.id, name: i.name })),
      notes: (raw.notes ?? []).slice(0, 4),
    },
  };
}

export async function applyCatalogLayout(proposal: {
  categoryOrder: string[];
  featured: string[];
}): Promise<{ error: string | null }> {
  const business = await getCurrentBusiness();
  if (!business) return { error: "İşletme bulunamadı." };
  const supabase = await createClient();

  const [categories, items] = await Promise.all([getCategories(business.id), getItems(business.id)]);
  const ownCategory = new Set(categories.map((c) => c.id));
  const ownItem = new Set(items.map((i) => i.id));
  const featured = new Set(proposal.featured.filter((id) => ownItem.has(id)));

  const updates = [
    ...proposal.categoryOrder
      .filter((id) => ownCategory.has(id))
      .map((id, i) => supabase.from("categories").update({ sort_order: i }).eq("id", id)),
    ...items
      .filter((i) => (i.is_featured === true) !== featured.has(i.id))
      .map((i) => supabase.from("services_or_items").update({ is_featured: featured.has(i.id) }).eq("id", i.id)),
  ];
  const results = await Promise.all(updates);
  const failed = results.find((r) => r.error);
  if (failed?.error) return { error: failed.error.message };

  revalidatePath("/dashboard/catalog");
  revalidatePath("/[slug]", "page");
  return { error: null };
}
