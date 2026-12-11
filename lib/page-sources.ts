// Where a visitor came from. Owners share links tagged ?k=<source>; when
// there's no tag the referrer is used as a hint. Labels are shown in Analiz.

export const SOURCE_LABELS: Record<string, string> = {
  qr: "Masadaki QR kod",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
  maps: "Google Maps",
  google: "Google arama",
  facebook: "Facebook",
  tiktok: "TikTok",
  paylasim: "Müşteri paylaşımı",
  direct: "Doğrudan / diğer",
};

/** Links the owner can hand out, each tagged so visits are attributed. */
export const SHAREABLE_SOURCES: { key: string; label: string; hint: string }[] = [
  { key: "instagram", label: "Instagram biyografisi", hint: "Profilindeki link alanına koy." },
  { key: "whatsapp", label: "WhatsApp", hint: "Durumda ve müşteri mesajlarında kullan." },
  { key: "maps", label: "Google Maps işletme profili", hint: "Google işletme profilinde web sitesi olarak ekle." },
  { key: "qr", label: "Masadaki QR kod", hint: "Panelden indirdiğin QR kod zaten bu linki açar." },
];

export function sanitizeSource(raw: string | null | undefined): string | null {
  const value = raw?.trim().toLowerCase();
  if (!value) return null;
  return /^[a-z0-9_-]{1,32}$/.test(value) ? value : null;
}

export function sourceFromReferrer(referrer: string, ownHost: string): string {
  if (!referrer) return "direct";
  let host = "";
  try {
    host = new URL(referrer).hostname.replace(/^www\./, "");
  } catch {
    return "direct";
  }
  if (!host || host === ownHost) return "direct";
  if (host.includes("instagram")) return "instagram";
  if (host.includes("facebook") || host === "l.facebook.com" || host === "fb.com") return "facebook";
  if (host.includes("whatsapp") || host === "wa.me") return "whatsapp";
  if (host.includes("tiktok")) return "tiktok";
  if (host.startsWith("maps.") || host.includes("maps.app")) return "maps";
  if (host.includes("google.")) return "google";
  return "direct";
}

export function sourceLabel(key: string): string {
  return SOURCE_LABELS[key] ?? key;
}
