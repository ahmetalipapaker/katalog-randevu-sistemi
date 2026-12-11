import { Caveat, Inter, Playfair_Display } from "next/font/google";
import type { FontStyle } from "@/lib/social/post-image";

// Fonts for drawing on the canvas. latin-ext carries the Turkish letters
// (ş, ğ, ı, İ), which the page's own Inter subset leaves to a fallback font.
// preload: false keeps them off every other page; they are fetched on demand.
const inter = Inter({ subsets: ["latin", "latin-ext"], weight: ["500", "600", "700", "800"], preload: false });
const playfair = Playfair_Display({ subsets: ["latin", "latin-ext"], weight: ["700"], preload: false });
const caveat = Caveat({ subsets: ["latin", "latin-ext"], weight: ["700"], preload: false });

export const CANVAS_BODY_FONT = inter.style.fontFamily;

export const CANVAS_HEADLINE_FONTS: Record<FontStyle, { family: string; weight: number }> = {
  modern: { family: inter.style.fontFamily, weight: 800 },
  elegant: { family: playfair.style.fontFamily, weight: 700 },
  handwritten: { family: caveat.style.fontFamily, weight: 700 },
};

const SAMPLE = "AaĞğŞşİıÖöÜüÇç 0123456789 ₺";

/** Makes sure the faces the canvas needs are downloaded before drawing. */
export async function loadCanvasFonts(style: FontStyle): Promise<void> {
  const head = CANVAS_HEADLINE_FONTS[style];
  await Promise.all([
    ...[500, 600, 700, 800].map((w) => document.fonts.load(`${w} 40px ${CANVAS_BODY_FONT}`, SAMPLE)),
    document.fonts.load(`${head.weight} 40px ${head.family}`, SAMPLE),
  ]).catch(() => undefined);
}
