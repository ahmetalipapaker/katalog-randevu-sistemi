// Pure helpers and option types for the Paylaşım Stüdyosu image maker. The
// canvas drawing lives in components/social/post-image-draw.ts; everything
// here stays canvas-free so it can be unit tested.

export type ImageFormat = "story" | "post";

export const IMAGE_SIZES: Record<ImageFormat, { width: number; height: number; label: string }> = {
  story: { width: 1080, height: 1920, label: "Story / WhatsApp durumu (9:16)" },
  post: { width: 1080, height: 1080, label: "Instagram gönderisi (1:1)" },
};

export type TemplateKey = "classic" | "framed" | "split" | "pricetag" | "minimal";

export const TEMPLATES: Record<TemplateKey, { label: string; hint: string }> = {
  classic: { label: "Klasik", hint: "Tam fotoğraf, üstünde yazı" },
  framed: { label: "Çerçeveli", hint: "Fotoğraf kartın içinde, etrafı işletme rengi" },
  split: { label: "İkiye bölünmüş", hint: "Üstte fotoğraf, altta renkli panel" },
  pricetag: { label: "Fiyat etiketi", hint: "Fiyat büyük yuvarlak etikette" },
  minimal: { label: "Sade", hint: "Açık zemin, şık ve sakin" },
};

export type FontStyle = "modern" | "elegant" | "handwritten";
export const FONT_STYLES: Record<FontStyle, string> = {
  modern: "Modern",
  elegant: "Zarif",
  handwritten: "El yazısı",
};

export type TextPosition = "top" | "center" | "bottom";
export const TEXT_POSITIONS: Record<TextPosition, string> = { top: "Üstte", center: "Ortada", bottom: "Altta" };

export type TextSize = "s" | "m" | "l";
export const TEXT_SIZES: Record<TextSize, { label: string; scale: number }> = {
  s: { label: "Küçük", scale: 0.8 },
  m: { label: "Orta", scale: 1 },
  l: { label: "Büyük", scale: 1.2 },
};

export const BADGE_PRESETS = ["YENİ", "%20 İNDİRİM", "SADECE BUGÜN", "HAFTA SONU", "ŞEFİN ÖNERİSİ", "FIRSAT"] as const;

export type CtaKey = "none" | "link" | "whatsapp" | "instagram" | "custom";

export type PhotoFilters = { brightness: number; warmth: number; saturation: number };
export const NO_FILTERS: PhotoFilters = { brightness: 0, warmth: 0, saturation: 0 };
export const FILTER_LABELS: Record<keyof PhotoFilters, string> = {
  brightness: "Parlaklık",
  warmth: "Sıcaklık",
  saturation: "Canlılık",
};
/** One-tap looks for photos taken in poor light. */
export const FILTER_PRESETS: { label: string; filters: PhotoFilters }[] = [
  { label: "Orijinal", filters: NO_FILTERS },
  { label: "Aydınlat", filters: { brightness: 25, warmth: 5, saturation: 10 } },
  { label: "Sıcak", filters: { brightness: 8, warmth: 30, saturation: 15 } },
  { label: "Canlı", filters: { brightness: 5, warmth: 0, saturation: 35 } },
];

export const MAX_MENU_ITEMS = 6;

/** Source rectangle that fills the destination like CSS object-fit: cover. */
export function coverRect(srcW: number, srcH: number, dstW: number, dstH: number) {
  const scale = Math.max(dstW / srcW, dstH / srcH);
  const sw = dstW / scale;
  const sh = dstH / scale;
  return { sx: (srcW - sw) / 2, sy: (srcH - sh) / 2, sw, sh };
}

/**
 * Greedy word wrap. Words longer than a line are kept whole; when the text
 * needs more than maxLines, the last line ends with an ellipsis.
 */
export function wrapText(measure: (s: string) => number, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (!current || measure(candidate) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;

  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last.includes(" ") && measure(`${last}…`) > maxWidth) last = last.slice(0, last.lastIndexOf(" "));
  kept[maxLines - 1] = `${last}…`;
  return kept;
}

/** Cuts a single line down to maxWidth with an ellipsis. */
export function fitLine(measure: (s: string) => number, text: string, maxWidth: number): string {
  if (measure(text) <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && measure(`${t}…`) > maxWidth) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

function parseHex(hex: string | null | undefined): [number, number, number] | null {
  const m = hex?.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
}

export const DEFAULT_BRAND = "#16a34a";

/** Mixes a hex color toward black (amount < 0) or white (amount > 0). */
export function shade(hex: string | null | undefined, amount: number): string {
  const rgb = parseHex(hex) ?? parseHex(DEFAULT_BRAND)!;
  const target = amount < 0 ? 0 : 255;
  const t = Math.min(1, Math.abs(amount));
  const [r, g, b] = rgb.map((c) => Math.round(c + (target - c) * t));
  return `rgb(${r}, ${g}, ${b})`;
}

/** True for pastel / light brand colors that need dark text on top. */
export function isLightColor(hex: string | null | undefined): boolean {
  const rgb = parseHex(hex) ?? parseHex(DEFAULT_BRAND)!;
  const [r, g, b] = rgb.map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45;
}

/** Short display address for the image footer, e.g. "site.app/tartolet-menu". */
export function displayUrl(origin: string, slug: string): string {
  return `${origin.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "")}/${slug}`;
}

/** "@kullanici" from an Instagram profile URL or a bare handle; null if none. */
export function instagramHandle(value: string | null | undefined): string | null {
  const raw = value?.trim();
  if (!raw) return null;
  const fromUrl = raw.match(/instagram\.com\/([A-Za-z0-9._]+)/i)?.[1];
  const handle = (fromUrl ?? raw).replace(/^@/, "").replace(/\/.*$/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(handle) ? `@${handle}` : null;
}

export function ctaText(
  key: CtaKey,
  ctx: { bookingEnabled: boolean; isBarber: boolean; instagram: string | null; custom: string }
): string {
  switch (key) {
    case "link":
      return ctx.bookingEnabled ? `${ctx.isBarber ? "Randevu" : "Rezervasyon"} için linke dokun` : "Menü için linke dokun";
    case "whatsapp":
      return "WhatsApp'tan yazın";
    case "instagram":
      return ctx.instagram ? `Instagram: ${ctx.instagram}` : "";
    case "custom":
      return ctx.custom.trim();
    default:
      return "";
  }
}

/**
 * Brightness / warmth / saturation on raw RGBA pixels, in place. Each value
 * runs from -50 to 50. Done by hand rather than with ctx.filter because
 * Safari ignores canvas filters.
 */
export function applyFilters(data: Uint8ClampedArray, f: PhotoFilters): void {
  if (!f.brightness && !f.warmth && !f.saturation) return;
  const bright = 1 + f.brightness / 100;
  const sat = 1 + f.saturation / 50;
  const warm = f.warmth * 0.6;
  for (let i = 0; i < data.length; i += 4) {
    let r = data[i] * bright;
    let g = data[i + 1] * bright;
    let b = data[i + 2] * bright;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    r = lum + (r - lum) * sat + warm;
    g = lum + (g - lum) * sat + warm * 0.25;
    b = lum + (b - lum) * sat - warm;
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}
