import type { CSSProperties } from "react";
import type { ButtonStyle, SectionConfig, SectionId } from "@/lib/types/database";

interface ParsedColor {
  h: number;
  sPct: number;
  lPct: number;
  luminance: number;
}

function parseHexColor(hex: string | null | undefined): ParsedColor | null {
  const match = hex?.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!match) return null;

  const [r, g, b] = match.slice(1).map((part) => parseInt(part, 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }

  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return { h, sPct: Math.round(s * 100), lPct: Math.round(l * 100), luminance };
}

const DARK_BACKGROUND_LUMINANCE = 0.18;

// A business can pick a dark page background (e.g. the "Neon Gece" template),
// but the shadcn defaults are light-theme: dark text, white cards. This flips
// text, cards, borders and the brand tint to a dark scheme built from the
// background's own hue, so everything on the page stays readable.
export function getSurfaceStyle(
  backgroundColor: string | null | undefined,
  themeColor: string | null | undefined
): CSSProperties | undefined {
  const bg = parseHexColor(backgroundColor);
  if (!bg || bg.luminance >= DARK_BACKGROUND_LUMINANCE) return undefined;

  const { h, sPct, lPct } = bg;
  const brand = parseHexColor(themeColor);
  const tone = (sMax: number, lift: number) => `${h} ${Math.min(sPct, sMax)}% ${Math.min(lPct + lift, 40)}%`;

  return {
    "--background": `${h} ${sPct}% ${lPct}%`,
    "--foreground": "0 0% 96%",
    "--card": tone(30, 7),
    "--card-foreground": "0 0% 96%",
    "--muted": tone(25, 11),
    "--muted-foreground": `${h} 8% 70%`,
    "--secondary": tone(25, 11),
    "--secondary-foreground": "0 0% 96%",
    "--border": tone(20, 16),
    "--input": tone(20, 16),
    ...(brand && {
      "--accent": `${brand.h} ${Math.min(brand.sPct, 45)}% ${Math.min(lPct + 14, 40)}%`,
      "--accent-foreground": `${brand.h} ${Math.min(brand.sPct, 80)}% 85%`,
    }),
  } as CSSProperties;
}

// Maps a business's hex theme color onto the shadcn CSS variables, so the
// stock `bg-primary`, `hover:bg-primary/90` and `ring-ring` classes follow the
// brand. Inline backgroundColor can't do this: it overrides hover classes.
// `canvas` also tints the page background and borders with the brand hue — for
// the business panel only; the public page's backdrop is the business's own choice.
export function getBrandStyle(
  themeColor: string | null | undefined,
  { canvas = false }: { canvas?: boolean } = {}
): CSSProperties | undefined {
  const color = parseHexColor(themeColor);
  if (!color) {
    return canvas ? ({ "--background": "348 18% 95%", "--border": "348 12% 87%" } as CSSProperties) : undefined;
  }

  const { h, sPct, lPct, luminance } = color;
  const hsl = `${h} ${sPct}% ${lPct}%`;
  // White text unless it drops below 3:1 contrast (light/pastel brand colors).
  const foreground = 1.05 / (luminance + 0.05) < 3 ? "0 0% 9%" : "0 0% 98%";

  return {
    "--primary": hsl,
    "--ring": hsl,
    "--primary-foreground": foreground,
    "--accent": `${h} ${Math.min(sPct, 70)}% 94%`,
    "--accent-foreground": `${h} ${sPct}% ${Math.min(lPct, 28)}%`,
    ...(canvas && {
      "--background": `${h} ${Math.min(sPct, 28)}% 95%`,
      "--border": `${h} ${Math.min(sPct, 18)}% 87%`,
    }),
  } as CSSProperties;
}

export const BUTTON_STYLE_OPTIONS: { value: ButtonStyle; label: string; radiusClass: string }[] = [
  { value: "rounded", label: "Köşeli", radiusClass: "rounded-md" },
  { value: "pill", label: "Yuvarlak (Hap)", radiusClass: "rounded-full" },
  { value: "square", label: "Keskin Köşe", radiusClass: "rounded-none" },
];

export function getButtonRadiusClass(value: string | null | undefined): string {
  return BUTTON_STYLE_OPTIONS.find((b) => b.value === value)?.radiusClass ?? "rounded-md";
}

export const SECTION_LABELS: Record<SectionId, string> = {
  about: "Hakkımızda",
  social: "Sosyal Medya Linkleri",
};

const DEFAULT_SECTION_ORDER: SectionConfig[] = [
  { id: "about", visible: true },
  { id: "social", visible: true },
];

export function getSectionConfig(raw: unknown): SectionConfig[] {
  if (!Array.isArray(raw)) return DEFAULT_SECTION_ORDER;

  const seen = new Set<SectionId>();
  const result: SectionConfig[] = [];
  for (const entry of raw) {
    if (
      entry &&
      typeof entry === "object" &&
      (entry as SectionConfig).id in SECTION_LABELS &&
      typeof (entry as SectionConfig).visible === "boolean" &&
      !seen.has((entry as SectionConfig).id)
    ) {
      seen.add((entry as SectionConfig).id);
      result.push(entry as SectionConfig);
    }
  }

  for (const fallback of DEFAULT_SECTION_ORDER) {
    if (!seen.has(fallback.id)) result.push(fallback);
  }

  return result.length > 0 ? result : DEFAULT_SECTION_ORDER;
}
