import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { ImageOff, Instagram, MapPin, MessageCircle, Navigation, Share2, Sparkles } from "lucide-react";
import type { BusinessType, ButtonStyle, FontChoice, SectionConfig } from "@/lib/types/database";
import { getFontOption } from "@/lib/fonts";
import { getBrandStyle, getButtonRadiusClass, getSectionConfig, getSurfaceStyle } from "@/lib/business-presentation";
import { getCatalogLabel, getBookingCtaLabel } from "@/lib/business-categories";
import { cn } from "@/lib/utils";

interface PublicPagePreviewProps {
  name: string;
  businessType: BusinessType;
  customerAiEnabled: boolean;
  logoUrl: string | null;
  coverUrl: string | null;
  themeColor: string | null;
  backgroundColor?: string | null;
  aboutText: string;
  instagramUrl: string;
  whatsappNumber: string;
  address?: string;
  hasDirections?: boolean;
  fontFamily?: FontChoice | null;
  buttonStyle?: ButtonStyle | null;
  sections?: SectionConfig[];
  catalogLabel?: string | null;
  bookingCtaLabel?: string | null;
}

// Mirrors app/[slug]/page.tsx at a small scale. The panel re-tints
// --background/--border for its own canvas, so the public defaults are
// restored here before the business's colors are applied.
const PUBLIC_DEFAULTS = { "--background": "60 9% 97%", "--border": "60 6% 89%" };

export function PublicPagePreview({
  name,
  businessType,
  customerAiEnabled,
  logoUrl,
  coverUrl,
  themeColor,
  backgroundColor,
  aboutText,
  instagramUrl,
  whatsappNumber,
  address,
  hasDirections,
  fontFamily,
  buttonStyle,
  sections,
  catalogLabel,
  bookingCtaLabel,
}: PublicPagePreviewProps) {
  const fontOption = getFontOption(fontFamily);
  const resolvedSections = getSectionConfig(sections ?? null);
  const noun = businessType === "barber" ? "hizmet" : "ürün";

  const sectionContent: Record<string, ReactNode> = {
    about: aboutText ? <p className="line-clamp-2 text-[11px] text-muted-foreground">{aboutText}</p> : null,
    social:
      instagramUrl || whatsappNumber ? (
        <div className="flex gap-1.5">
          {whatsappNumber && (
            <span className="flex h-7 flex-1 items-center justify-center gap-1 rounded-lg bg-accent text-[10px] font-medium text-accent-foreground">
              <MessageCircle className="h-3 w-3" />
              WhatsApp
            </span>
          )}
          {instagramUrl && (
            <span className="flex h-7 flex-1 items-center justify-center gap-1 rounded-lg bg-accent text-[10px] font-medium text-accent-foreground">
              <Instagram className="h-3 w-3" />
              Instagram
            </span>
          )}
        </div>
      ) : null,
  };

  return (
    <div
      className="relative mx-auto w-full max-w-[280px]"
      style={
        {
          ...PUBLIC_DEFAULTS,
          ...getBrandStyle(themeColor),
          ...getSurfaceStyle(backgroundColor, themeColor),
          "--page-bg": backgroundColor || "hsl(60 9% 97%)",
        } as CSSProperties
      }
    >
      <div
        className={cn(
          "overflow-hidden rounded-2xl border bg-[var(--page-bg)] text-foreground shadow-sm",
          fontOption?.className
        )}
        style={fontOption ? { fontFamily: fontOption.cssVar } : undefined}
      >
        <div className="relative h-24 w-full bg-muted">
          {coverUrl && (
            <Image src={coverUrl} alt="" width={280} height={96} unoptimized className="h-full w-full object-cover" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-transparent from-40% to-[var(--page-bg)]" />
          <span className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[9px] font-medium text-zinc-800">
            <Share2 className="h-2.5 w-2.5" />
            Paylaş
          </span>
        </div>

        <div className="-mt-7 space-y-2 px-3">
          {logoUrl ? (
            <Image
              src={logoUrl}
              alt=""
              width={48}
              height={48}
              unoptimized
              className="relative h-12 w-12 rounded-full border-2 border-[var(--page-bg)] bg-card object-cover shadow"
            />
          ) : (
            <div className="h-6" />
          )}
          <p className="text-sm font-semibold leading-tight">{name || "İşletme Adı"}</p>
          {resolvedSections
            .filter((s) => s.visible && sectionContent[s.id])
            .map((s) => (
              <div key={s.id}>{sectionContent[s.id]}</div>
            ))}
          {hasDirections && (
            <div className="flex items-center gap-1.5 rounded-lg border bg-card p-1 pl-2">
              <MapPin className="h-3 w-3 shrink-0 text-primary" />
              <p className="line-clamp-1 min-w-0 flex-1 text-[10px] text-muted-foreground">
                {address?.trim() || "Konumumuz Google Haritalar'da"}
              </p>
              <span
                className={cn(
                  "flex shrink-0 items-center gap-1 bg-primary px-2 py-1 text-[9px] font-medium text-primary-foreground",
                  getButtonRadiusClass(buttonStyle)
                )}
              >
                <Navigation className="h-2.5 w-2.5" />
                Yol Tarifi
              </span>
            </div>
          )}
        </div>

        <div className="space-y-2 px-3 pb-3 pt-4">
          <p className="text-xs font-semibold">
            {getCatalogLabel({ catalog_label: catalogLabel ?? null, business_type: businessType })}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {["Kategori 1", "Kategori 2"].map((label) => (
              <div key={label} className="relative aspect-[4/5] overflow-hidden rounded-xl bg-muted">
                <ImageOff className="absolute left-1/2 top-1/3 h-4 w-4 -translate-x-1/2 text-muted-foreground/40" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2 pt-6 text-white">
                  <p className="text-[10px] font-medium leading-tight">{label}</p>
                  <p className="text-[9px] text-white/80">3 {noun}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="px-2 pb-2">
          <div className="flex items-center gap-2 rounded-xl border bg-card p-1.5 pl-2.5 shadow-sm">
            <p className="min-w-0 flex-1 text-[9px] leading-tight text-muted-foreground">Bugün saat seçebilirsin</p>
            <span
              className={cn(
                "shrink-0 bg-primary px-3 py-1.5 text-[10px] font-medium text-primary-foreground",
                getButtonRadiusClass(buttonStyle)
              )}
            >
              {getBookingCtaLabel({ booking_cta_label: bookingCtaLabel ?? null, business_type: businessType })}
            </span>
          </div>
        </div>
      </div>

      {customerAiEnabled && (
        <div
          className="absolute bottom-14 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md"
          aria-label="Müşteri AI önerisi aktif"
          title="Müşteri AI önerisi aktif"
        >
          <Sparkles className="h-3.5 w-3.5" />
        </div>
      )}
    </div>
  );
}
