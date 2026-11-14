import type { ReactNode } from "react";
import Image from "next/image";
import { Instagram, MessageCircle } from "lucide-react";
import type { BusinessType, ButtonStyle, FontChoice, SectionConfig } from "@/lib/types/database";
import { getFontOption } from "@/lib/fonts";
import { getButtonRadiusClass, getSectionConfig } from "@/lib/business-presentation";
import { getCatalogLabel, getBookingCtaLabel } from "@/lib/business-categories";
import { cn } from "@/lib/utils";

interface PublicPagePreviewProps {
  name: string;
  businessType: BusinessType;
  logoUrl: string | null;
  coverUrl: string | null;
  themeColor: string | null;
  backgroundColor?: string | null;
  aboutText: string;
  instagramUrl: string;
  whatsappNumber: string;
  fontFamily?: FontChoice | null;
  buttonStyle?: ButtonStyle | null;
  sections?: SectionConfig[];
  catalogLabel?: string | null;
  bookingCtaLabel?: string | null;
}

export function PublicPagePreview({
  name,
  businessType,
  logoUrl,
  coverUrl,
  themeColor,
  backgroundColor,
  aboutText,
  instagramUrl,
  whatsappNumber,
  fontFamily,
  buttonStyle,
  sections,
  catalogLabel,
  bookingCtaLabel,
}: PublicPagePreviewProps) {
  const accentColor = themeColor || undefined;
  const fontOption = getFontOption(fontFamily);
  const resolvedSections = getSectionConfig(sections ?? null);

  const sectionContent: Record<string, ReactNode> = {
    about: aboutText ? <p className="mt-1 text-[11px] text-muted-foreground">{aboutText}</p> : null,
    social:
      instagramUrl || whatsappNumber ? (
        <div className="mt-2 flex gap-2">
          {instagramUrl && <Instagram className="h-3.5 w-3.5 text-muted-foreground" />}
          {whatsappNumber && <MessageCircle className="h-3.5 w-3.5 text-muted-foreground" />}
        </div>
      ) : null,
  };

  return (
    <div
      className={cn("mx-auto w-full max-w-[280px] overflow-hidden rounded-xl border shadow-sm", fontOption?.className)}
      style={{
        ...(fontOption ? { fontFamily: fontOption.cssVar } : undefined),
        ...(backgroundColor ? { backgroundColor } : undefined),
      }}
    >
      {coverUrl && (
        <div className="h-20 w-full overflow-hidden bg-muted">
          <Image src={coverUrl} alt="" width={280} height={80} unoptimized className="h-full w-full object-cover" />
        </div>
      )}
      <div className="border-b p-3">
        {logoUrl && (
          <Image
            src={logoUrl}
            alt=""
            width={48}
            height={48}
            unoptimized
            className="mb-2 h-12 w-12 rounded-full border-2 border-background object-cover shadow"
          />
        )}
        <p className="text-sm font-semibold">{name || "İşletme Adı"}</p>
        <p className="text-xs font-medium" style={{ color: accentColor }}>
          {getCatalogLabel({ catalog_label: catalogLabel ?? null, business_type: businessType })}
        </p>
        {resolvedSections.filter((s) => s.visible).map((s) => <span key={s.id}>{sectionContent[s.id]}</span>)}
      </div>
      <div className="space-y-2 p-3">
        <div className="h-2 w-2/3 rounded bg-muted" />
        <div className="h-8 rounded border" />
      </div>
      <div className="flex justify-center pb-3">
        <div
          className={cn("px-4 py-1.5 text-[11px] font-medium text-white", getButtonRadiusClass(buttonStyle))}
          style={{ backgroundColor: accentColor ?? "#18181b" }}
        >
          {getBookingCtaLabel({ booking_cta_label: bookingCtaLabel ?? null, business_type: businessType })}
        </div>
      </div>
    </div>
  );
}
