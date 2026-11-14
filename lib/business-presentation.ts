import type { ButtonStyle, SectionConfig, SectionId } from "@/lib/types/database";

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
