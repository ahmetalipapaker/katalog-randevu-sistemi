// Pure helpers for the Paylaşım Stüdyosu image maker. The drawing itself
// lives in components/social/PostImageMaker.tsx; these stay canvas-free so
// they can be unit tested.

export type ImageFormat = "story" | "post";

export const IMAGE_SIZES: Record<ImageFormat, { width: number; height: number; label: string }> = {
  story: { width: 1080, height: 1920, label: "Story / WhatsApp durumu (9:16)" },
  post: { width: 1080, height: 1080, label: "Instagram gönderisi (1:1)" },
};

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

/** Short display address for the image footer, e.g. "site.app/tartolet-menu". */
export function displayUrl(origin: string, slug: string): string {
  return `${origin.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "")}/${slug}`;
}
