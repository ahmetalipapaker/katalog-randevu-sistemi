"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Instagram, MessageCircle, Sparkles } from "lucide-react";
import type { BusinessPlan, BusinessType, ButtonStyle, FontChoice, SectionConfig } from "@/lib/types/database";
import { getFontOption } from "@/lib/fonts";
import { getButtonRadiusClass, getSectionConfig } from "@/lib/business-presentation";
import { getCatalogLabel, getBookingCtaLabel } from "@/lib/business-categories";
import { cn } from "@/lib/utils";

interface PublicPagePreviewProps {
  name: string;
  businessType: BusinessType;
  plan: BusinessPlan;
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
  plan,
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
  const [showAiNote, setShowAiNote] = useState(false);
  const accentColor = themeColor || undefined;
  const fontOption = getFontOption(fontFamily);
  const resolvedSections = getSectionConfig(sections ?? null);
  const isPro = plan === "pro";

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
    <div className="relative mx-auto w-full max-w-[280px]">
      <div
        className={cn("overflow-hidden rounded-xl border shadow-sm", fontOption?.className)}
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

      <button
        type="button"
        onClick={() => setShowAiNote((v) => !v)}
        className="absolute bottom-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full shadow-md"
        style={{ backgroundColor: accentColor ?? "#18181b" }}
        aria-label="Müşteri AI önerisi"
      >
        <Sparkles className="h-3.5 w-3.5 text-white" />
      </button>

      {showAiNote && (
        <div className="absolute bottom-12 right-2.5 z-10 w-48 rounded-lg border bg-background p-2.5 text-[11px] shadow-lg">
          {isPro ? (
            <p>Müşteri AI önerisi çok yakında burada aktif olacak.</p>
          ) : (
            <>
              <p className="font-medium">Müşteri AI önerisi — Pro özelliği</p>
              <p className="mt-1 text-muted-foreground">
                Müşterilerin ürün/hizmet önerisi alabilmesi için Pro plana geçmen gerekiyor.
              </p>
              <Link href="/dashboard/kilavuz#planlar" className="mt-1.5 inline-block underline">
                Planları gör
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
