import { Inter, Playfair_Display, Caveat, Poppins } from "next/font/google";
import type { FontChoice } from "@/lib/types/database";

const inter = Inter({ subsets: ["latin"], variable: "--font-business-inter" });
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-business-playfair" });
const caveat = Caveat({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-business-caveat" });
const poppins = Poppins({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-business-poppins" });

export const FONT_OPTIONS: {
  value: FontChoice;
  label: string;
  className: string;
  cssVar: string;
}[] = [
  { value: "inter", label: "Modern (Inter)", className: inter.variable, cssVar: "var(--font-business-inter)" },
  {
    value: "playfair",
    label: "Klasik (Playfair)",
    className: playfair.variable,
    cssVar: "var(--font-business-playfair)",
  },
  {
    value: "caveat",
    label: "El Yazısı (Caveat)",
    className: caveat.variable,
    cssVar: "var(--font-business-caveat)",
  },
  {
    value: "poppins",
    label: "Yuvarlak (Poppins)",
    className: poppins.variable,
    cssVar: "var(--font-business-poppins)",
  },
];

export function getFontOption(value: string | null | undefined) {
  return FONT_OPTIONS.find((f) => f.value === value) ?? null;
}
