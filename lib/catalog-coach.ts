// Katalog Koçu: looks at how the catalog is organised and what customers do
// with it, and turns that into a short, ordered to-do list for the owner.
// Pure functions only, so every rule is unit-tested (catalog-coach.test.ts).

import type { BusinessType } from "@/lib/types/database";

export type CoachSeverity = "high" | "medium" | "low";

export type CoachTask = {
  id: string;
  severity: CoachSeverity;
  title: string;
  detail: string;
  action?: { label: string; href: string };
};

export type CoachCategory = { id: string; name: string; image_url: string | null };

export type CoachItem = {
  id: string;
  name: string;
  category_id: string | null;
  is_active: boolean;
  image_url: string | null;
  description: string | null;
  is_featured?: boolean | null;
  price: number;
  sale_price?: number | null;
};

export type CoachInput = {
  businessType: BusinessType;
  /** In the order customers see them. */
  categories: CoachCategory[];
  items: CoachItem[];
  /** Taps in the last 30 days. Item views only count photo taps. */
  categoryViews: Record<string, number>;
  itemViews: Record<string, number>;
  likes: Record<string, number>;
  dislikes: Record<string, number>;
};

export type CoachResult = {
  score: number;
  tasks: CoachTask[];
  /** Suggested category layout when the catalog has little structure yet. */
  template: string[] | null;
};

export const CATEGORY_TEMPLATES: Record<BusinessType, string[]> = {
  cafe: ["Kahveler", "Soğuk İçecekler", "Çaylar", "Tatlılar", "Atıştırmalıklar"],
  barber: ["Saç", "Sakal", "Bakım", "Paket Hizmetler"],
};

export const CATALOG_GOLDEN_RULES = [
  "En çok satan ya da en çok bakılan kategoriyi en üste koy; müşteri ilk gördüğünden seçer.",
  "Satmak istediğin 3-5 ürünü ⭐ ile öne çıkar. Hem kendi kategorisinde hem en üstte görünür.",
  "Bir kategoride 5-12 ürün ideal. Daha fazlası kaybolur, tek ürünlü kategori boş görünür.",
  "Her ürüne net bir fotoğraf koy; fotoğraflı ürünlere çok daha fazla dokunuluyor.",
  "Açıklamaya içerik, boy ya da süre yaz: “Çift shot espresso, 350 ml” gibi.",
  "Kampanyayı kampanya fiyatıyla göster ve süreli tut; bitince fiyatı sil.",
];

const PENALTY: Record<CoachSeverity, number> = { high: 2, medium: 1, low: 0.5 };
const SEVERITY_ORDER: Record<CoachSeverity, number> = { high: 0, medium: 1, low: 2 };

const MAX_FEATURED_SHOWN = 8;
const BIG_CATEGORY = 15;
const POPULAR_LIKES = 3;
const POPULAR_VIEWS = 10;
const ENOUGH_ITEM_VIEWS = 30;
const ENOUGH_CATEGORY_VIEWS = 5;

function listNames(names: string[], max = 3): string {
  const shown = names.slice(0, max).join(", ");
  return names.length > max ? `${shown} ve ${names.length - max} tane daha` : shown;
}

const itemHref = (id: string) => `#item-${id}`;
const categoryHref = (id: string | null) => (id ? `#cat-${id}` : "#cat-none");

export function coachCatalog(input: CoachInput): CoachResult {
  const noun = input.businessType === "barber" ? "hizmet" : "ürün";
  const active = input.items.filter((i) => i.is_active);
  const tasks: CoachTask[] = [];

  if (active.length === 0) {
    return {
      score: 0,
      tasks: [
        {
          id: "empty",
          severity: "high",
          title: `Kataloğunda görünen ${noun} yok`,
          detail: `Müşteri sayfan boş görünüyor. Önce birkaç kategori, sonra ${noun}lerini ekle.`,
          action: { label: "Kategori ekle", href: "#katalog-ekle" },
        },
      ],
      template: CATEGORY_TEMPLATES[input.businessType],
    };
  }

  const views = (id: string) => input.itemViews[id] ?? 0;
  const byInterest = (a: CoachItem, b: CoachItem) =>
    views(b.id) + (input.likes[b.id] ?? 0) * 3 - (views(a.id) + (input.likes[a.id] ?? 0) * 3);

  // --- Öne çıkanlar ---------------------------------------------------------
  const featured = active.filter((i) => i.is_featured === true);
  if (featured.length === 0 && active.length >= 4) {
    const suggestions = [...active].sort(byInterest).slice(0, 3);
    tasks.push({
      id: "no-featured",
      severity: "high",
      title: "Öne çıkardığın ürün yok",
      detail: `Satmak istediğin 3-5 ${noun}ü ⭐ ile öne çıkar; sayfanın en üstünde “Öne Çıkanlar” şeridinde görünür. Başlangıç için: ${listNames(suggestions.map((i) => i.name))}.`,
      action: { label: "Öne çıkar", href: itemHref(suggestions[0].id) },
    });
  } else if (featured.length > MAX_FEATURED_SHOWN) {
    tasks.push({
      id: "too-many-featured",
      severity: "low",
      title: `${featured.length} ${noun} öne çıkarılmış`,
      detail: `Şeritte sadece ilk ${MAX_FEATURED_SHOWN} tanesi görünüyor ve her şey öne çıkınca hiçbir şey öne çıkmıyor. 3-5 tanede kal.`,
    });
  }

  // --- Kategorisiz ürünler ----------------------------------------------------
  const uncategorized = active.filter((i) => !i.category_id);
  if (input.categories.length > 0 && uncategorized.length > 0) {
    tasks.push({
      id: "uncategorized",
      severity: uncategorized.length >= 3 ? "medium" : "low",
      title: `${uncategorized.length} ${noun} kategorisiz duruyor`,
      detail: `Bunlar müşteriye “Diğer” başlığında, en sonda görünüyor: ${listNames(uncategorized.map((i) => i.name))}. Uygun kategoriye taşı.`,
      action: { label: "Göster", href: categoryHref(null) },
    });
  }

  // --- Fotoğraf ve açıklama ---------------------------------------------------
  const noPhoto = active.filter((i) => !i.image_url).sort(byInterest);
  if (noPhoto.length > 0) {
    const ratio = noPhoto.length / active.length;
    tasks.push({
      id: "missing-photos",
      severity: ratio >= 0.5 ? "high" : ratio >= 0.2 ? "medium" : "low",
      title: `${noPhoto.length} ${noun}ün fotoğrafı yok`,
      detail: `Fotoğrafsız ${noun}lere çok daha az dokunuluyor. Önce şunlarla başla: ${listNames(noPhoto.map((i) => i.name))}.`,
      action: { label: "Fotoğraf ekle", href: itemHref(noPhoto[0].id) },
    });
  }

  const noDescription = active.filter((i) => !i.description?.trim());
  if (noDescription.length > 0) {
    tasks.push({
      id: "missing-descriptions",
      severity: noDescription.length / active.length >= 0.5 ? "medium" : "low",
      title: `${noDescription.length} ${noun}ün açıklaması yok`,
      detail: `Kısa bir açıklama (içerik, boy, süre) müşterinin karar vermesini kolaylaştırır. Örnek: ${listNames(noDescription.map((i) => i.name))}.`,
      action: { label: "Açıklama yaz", href: itemHref(noDescription[0].id) },
    });
  }

  // --- Kategori yapısı ---------------------------------------------------------
  const countIn = (categoryId: string) => active.filter((i) => i.category_id === categoryId).length;

  const empty = input.categories.filter((c) => countIn(c.id) === 0);
  if (empty.length > 0) {
    tasks.push({
      id: "empty-categories",
      severity: "medium",
      title: `${empty.length} kategori boş`,
      detail: `Müşteri açınca boş sayfa görüyor: ${listNames(empty.map((c) => c.name))}. ${noun.charAt(0).toUpperCase() + noun.slice(1)} ekle ya da kategoriyi sil.`,
      action: { label: "Göster", href: categoryHref(empty[0].id) },
    });
  }

  for (const c of input.categories) {
    const n = countIn(c.id);
    if (n > BIG_CATEGORY) {
      tasks.push({
        id: `big-${c.id}`,
        severity: "medium",
        title: `${c.name} kategorisinde ${n} ${noun} var`,
        detail: `Bu kadar uzun listede müşteri kayboluyor. İkiye bölmeyi düşün (örneğin “Sıcak” ve “Soğuk”).`,
        action: { label: "Göster", href: categoryHref(c.id) },
      });
    }
  }

  if (input.categories.length >= 3) {
    const single = input.categories.filter((c) => countIn(c.id) === 1);
    if (single.length > 0) {
      tasks.push({
        id: "single-item-categories",
        severity: "low",
        title: `${single.length} kategoride tek ${noun} var`,
        detail: `${listNames(single.map((c) => c.name))} tek başına boş görünüyor; benzer bir kategoriyle birleştir.`,
        action: { label: "Göster", href: categoryHref(single[0].id) },
      });
    }
  }

  const noImageCategories = input.categories.filter((c) => !c.image_url);
  if (input.categories.length >= 2 && noImageCategories.length >= Math.ceil(input.categories.length / 2)) {
    tasks.push({
      id: "category-images",
      severity: "low",
      title: `${noImageCategories.length} kategorinin görseli yok`,
      detail: "Müşteri sayfası kategorileri büyük görsellerle açılıyor; görselsiz kutular boş ve soluk duruyor.",
      action: { label: "Görsel ekle", href: categoryHref(noImageCategories[0].id) },
    });
  }

  // --- Müşteri ilgisine göre ---------------------------------------------------
  const categoryViewTotal = input.categories.reduce((sum, c) => sum + (input.categoryViews[c.id] ?? 0), 0);
  if (categoryViewTotal >= ENOUGH_CATEGORY_VIEWS && input.categories.length >= 3) {
    const ranked = [...input.categories].sort(
      (a, b) => (input.categoryViews[b.id] ?? 0) - (input.categoryViews[a.id] ?? 0)
    );
    const top = ranked[0];
    const position = input.categories.findIndex((c) => c.id === top.id);
    if (position >= 2 && (input.categoryViews[top.id] ?? 0) >= ENOUGH_CATEGORY_VIEWS) {
      tasks.push({
        id: "reorder-categories",
        severity: "medium",
        title: `En çok ${top.name} kategorisine bakılıyor ama ${position + 1}. sırada`,
        detail: `Son 30 günde ${input.categoryViews[top.id]} kez açıldı. En üste taşırsan müşteri aradığını hemen bulur.`,
        action: { label: "Yukarı taşı", href: categoryHref(top.id) },
      });
    }
  }

  const popularNotFeatured = active
    .filter((i) => i.is_featured !== true)
    .filter((i) => (input.likes[i.id] ?? 0) >= POPULAR_LIKES || views(i.id) >= POPULAR_VIEWS)
    .sort(byInterest);
  if (popularNotFeatured.length > 0) {
    const top = popularNotFeatured[0];
    const why =
      (input.likes[top.id] ?? 0) >= POPULAR_LIKES
        ? `${input.likes[top.id]} beğeni aldı`
        : `son 30 günde ${views(top.id)} kez açıldı`;
    tasks.push({
      id: "feature-popular",
      severity: "medium",
      title: `${top.name} ilgi görüyor ama öne çıkarılmamış`,
      detail: `${top.name} ${why}. ⭐ ile öne çıkar, daha çok kişi görsün.${popularNotFeatured.length > 1 ? ` Benzer durumda: ${listNames(popularNotFeatured.slice(1).map((i) => i.name))}.` : ""}`,
      action: { label: "Öne çıkar", href: itemHref(top.id) },
    });
  }

  const itemViewTotal = Object.values(input.itemViews).reduce((a, b) => a + b, 0);
  if (itemViewTotal >= ENOUGH_ITEM_VIEWS) {
    const ignored = active.filter((i) => i.image_url && views(i.id) === 0);
    if (ignored.length > 0) {
      tasks.push({
        id: "ignored-items",
        severity: "low",
        title: `${ignored.length} ${noun}e bu ay hiç bakılmadı`,
        detail: `${listNames(ignored.map((i) => i.name))}: fotoğrafını yenile, kampanyaya koy ya da menüden kaldır.`,
        action: { label: "Göster", href: itemHref(ignored[0].id) },
      });
    }
  }

  const disliked = active
    .filter((i) => (input.dislikes[i.id] ?? 0) >= 2 && (input.dislikes[i.id] ?? 0) >= (input.likes[i.id] ?? 0))
    .sort((a, b) => (input.dislikes[b.id] ?? 0) - (input.dislikes[a.id] ?? 0));
  if (disliked.length > 0) {
    const top = disliked[0];
    tasks.push({
      id: "disliked",
      severity: "medium",
      title: `${top.name} için olumsuz yorumlar birikiyor`,
      detail: `${input.dislikes[top.id]} müşteri beğenmediğini yazdı. Yorumları oku; fiyat, porsiyon ya da tarif mi?`,
      action: { label: "Yorumları oku", href: "/dashboard/analiz#yorumlar" },
    });
  }

  tasks.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
  const penalty = tasks.reduce((sum, t) => sum + PENALTY[t.severity], 0);
  const score = Math.max(0, Math.min(10, Math.round(10 - penalty)));

  const needsStructure =
    input.categories.length <= 1 && active.length >= 6
      ? true
      : input.categories.length > 0 && uncategorized.length / active.length > 0.5;

  return { score, tasks, template: needsStructure ? CATEGORY_TEMPLATES[input.businessType] : null };
}
