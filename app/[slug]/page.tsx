import type { CSSProperties, ReactNode } from "react";
import { notFound } from "next/navigation";
import Image from "next/image";
import { Instagram, MapPin, MessageCircle, Navigation } from "lucide-react";
import { getBusinessBySlug, getPublicCatalog, getPublicLikeCounts, getPublicStaff } from "@/lib/data/public";
import { cn } from "@/lib/utils";
import { getFontOption } from "@/lib/fonts";
import { getBrandStyle, getButtonRadiusClass, getSectionConfig, getSurfaceStyle } from "@/lib/business-presentation";
import { buildDirectionsUrl, buildMapEmbedUrl } from "@/lib/maps";
import { getCatalogLabel } from "@/lib/business-categories";
import { CategoryGroup } from "./CategoryGroup";
import { CategoryBrowser } from "./CategoryBrowser";
import { FeaturedStrip } from "./FeaturedStrip";
import { BookingButton } from "./BookingButton";
import { CustomerAssistantWidget } from "./CustomerAssistantWidget";
import { ShareButton } from "./ShareButton";
import { PageVisitTracker, TrackedLink } from "./PageTracking";

const POPULAR_MIN_LIKES = 3;
const POPULAR_MAX_ITEMS = 3;

function whatsappHref(number: string) {
  const digitsOnly = number.replace(/[^0-9]/g, "");
  return `https://wa.me/${digitsOnly}`;
}

const quickActionClass =
  "flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent text-sm font-medium text-accent-foreground transition-all duration-200 hover:-translate-y-px hover:shadow-sm active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:hover:translate-y-0";

export default async function PublicBusinessPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const business = await getBusinessBySlug(slug);
  if (!business) notFound();

  const [{ categories, items }, staff, likeCounts] = await Promise.all([
    getPublicCatalog(business.id),
    business.business_type === "barber" ? getPublicStaff(business.id) : Promise.resolve([]),
    getPublicLikeCounts(business.id),
  ]);
  const uncategorized = items.filter((item) => !item.category_id);
  const isEmpty = categories.length === 0 && uncategorized.length === 0;
  const featured = items.filter((item) => item.is_featured === true).slice(0, 8);

  const popularIds = Object.entries(likeCounts)
    .filter(([, count]) => count >= POPULAR_MIN_LIKES)
    .sort(([, a], [, b]) => b - a)
    .slice(0, POPULAR_MAX_ITEMS)
    .map(([id]) => id);

  const accentColor = business.theme_color ?? undefined;
  const fontOption = getFontOption(business.font_family);
  const sections = getSectionConfig(business.section_order);
  const catalogLabel = getCatalogLabel(business);
  const directionsUrl = buildDirectionsUrl(business.address, business.maps_url);
  const mapEmbedUrl = buildMapEmbedUrl(business.address, business.maps_url);

  const sectionContent: Record<string, ReactNode> = {
    about: business.about_text ? <p className="text-sm text-muted-foreground">{business.about_text}</p> : null,
    social:
      business.instagram_url || business.whatsapp_number ? (
        <div className="flex gap-2">
          {business.whatsapp_number && (
            <TrackedLink
              businessId={business.id}
              kind="whatsapp"
              href={whatsappHref(business.whatsapp_number)}
              className={quickActionClass}
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </TrackedLink>
          )}
          {business.instagram_url && (
            <TrackedLink
              businessId={business.id}
              kind="instagram"
              href={business.instagram_url}
              className={quickActionClass}
            >
              <Instagram className="h-4 w-4" />
              Instagram
            </TrackedLink>
          )}
        </div>
      ) : null,
  };

  return (
    <div
      className={cn("mx-auto min-h-screen max-w-lg pb-32 text-foreground", fontOption?.className)}
      style={
        {
          ...getBrandStyle(business.theme_color),
          ...getSurfaceStyle(business.background_color, business.theme_color),
          ...(fontOption ? { fontFamily: fontOption.cssVar } : undefined),
          "--page-bg": business.background_color ?? "hsl(var(--background))",
          backgroundColor: "var(--page-bg)",
        } as CSSProperties
      }
    >
      {business.cover_image_url ? (
        <div className="relative h-44 w-full overflow-hidden bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element -- arbitrary user-entered URL, not restricted to next/image's allowlisted domains */}
          <img src={business.cover_image_url} alt="" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent from-40% to-[var(--page-bg)]" />
          <ShareButton businessId={business.id} title={business.name} className="absolute right-3 top-3" />
        </div>
      ) : (
        <div className="flex justify-end px-4 pt-4">
          <ShareButton businessId={business.id} title={business.name} className="border bg-card" />
        </div>
      )}

      <header className={cn("space-y-3 px-4", business.cover_image_url ? "-mt-12" : "pt-2")}>
        {business.logo_url && (
          <Image
            src={business.logo_url}
            alt={business.name}
            width={96}
            height={96}
            className="relative h-20 w-20 rounded-full border-4 border-[var(--page-bg)] bg-card object-cover shadow-md"
          />
        )}
        <div>
          <h1 className="text-2xl font-semibold leading-tight">{business.name}</h1>
          {business.category && <p className="mt-0.5 text-sm text-muted-foreground">{business.category}</p>}
        </div>
        {sections
          .filter((s) => s.visible && sectionContent[s.id])
          .map((s) => (
            <div key={s.id}>{sectionContent[s.id]}</div>
          ))}
        {directionsUrl && (
          <div className="overflow-hidden rounded-xl border bg-card">
            {mapEmbedUrl && (
              <iframe
                src={mapEmbedUrl}
                title={`${business.name} konumu`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="block h-40 w-full border-0 border-b"
              />
            )}
            <div className="flex items-center gap-3 p-2 pl-3">
              <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden />
              <p className="line-clamp-2 min-w-0 flex-1 text-sm text-muted-foreground">
                {business.address || "Konumumuz Google Haritalar'da"}
              </p>
              <TrackedLink
                businessId={business.id}
                kind="directions"
                href={directionsUrl}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-all duration-200 hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  getButtonRadiusClass(business.button_style)
                )}
              >
                <Navigation className="h-4 w-4" aria-hidden />
                Yol Tarifi
              </TrackedLink>
            </div>
          </div>
        )}
      </header>

      <main className="space-y-4 px-4 pt-6">
        <h2 id="catalog" className="scroll-mt-4 text-lg font-semibold">
          {catalogLabel}
        </h2>
        {isEmpty ? (
          <p className="text-sm text-muted-foreground">
            Henüz {business.business_type === "barber" ? "hizmet" : "ürün"} eklenmemiş.
          </p>
        ) : categories.length === 0 ? (
          <div className="space-y-5">
          <FeaturedStrip items={featured} businessId={business.id} />
          <CategoryGroup
            category={null}
            items={uncategorized}
            businessType={business.business_type}
            businessId={business.id}
            likeCounts={likeCounts}
            popularIds={popularIds}
          />
          </div>
        ) : (
          <CategoryBrowser
            categories={categories}
            items={items}
            uncategorized={uncategorized}
            businessType={business.business_type}
            businessId={business.id}
            likeCounts={likeCounts}
            popularIds={popularIds}
            featured={featured}
          />
        )}
      </main>

      <PageVisitTracker businessId={business.id} />
      {business.booking_enabled !== false && <BookingButton business={business} items={items} staff={staff} />}

      {business.customer_ai_enabled && business.plan === "pro" && (
        <CustomerAssistantWidget businessId={business.id} catalogLabel={catalogLabel} accentColor={accentColor} />
      )}
    </div>
  );
}
