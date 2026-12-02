import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import Image from "next/image";
import { Instagram, MessageCircle } from "lucide-react";
import { getBusinessBySlug, getPublicCatalog, getPublicStaff } from "@/lib/data/public";
import { cn } from "@/lib/utils";
import { getFontOption } from "@/lib/fonts";
import { getBrandStyle, getSectionConfig } from "@/lib/business-presentation";
import { getCatalogLabel } from "@/lib/business-categories";
import { CategoryGroup } from "./CategoryGroup";
import { CategoryBrowser } from "./CategoryBrowser";
import { BookingButton } from "./BookingButton";
import { CustomerAssistantWidget } from "./CustomerAssistantWidget";

function whatsappHref(number: string) {
  const digitsOnly = number.replace(/[^0-9]/g, "");
  return `https://wa.me/${digitsOnly}`;
}

export default async function PublicBusinessPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const business = await getBusinessBySlug(slug);
  if (!business) notFound();

  const { categories, items } = await getPublicCatalog(business.id);
  const staff = business.business_type === "barber" ? await getPublicStaff(business.id) : [];
  const uncategorized = items.filter((item) => !item.category_id);
  const isEmpty = categories.length === 0 && uncategorized.length === 0;

  const accentColor = business.theme_color ?? undefined;
  const fontOption = getFontOption(business.font_family);
  const sections = getSectionConfig(business.section_order);

  const sectionContent: Record<string, ReactNode> = {
    about: business.about_text ? (
      <p className="mt-2 text-sm text-muted-foreground">{business.about_text}</p>
    ) : null,
    social: business.instagram_url || business.whatsapp_number ? (
      <div className="mt-3 flex gap-3">
        {business.instagram_url && (
          <a
            href={business.instagram_url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram"
            className="text-muted-foreground hover:text-foreground"
          >
            <Instagram className="h-5 w-5" />
          </a>
        )}
        {business.whatsapp_number && (
          <a
            href={whatsappHref(business.whatsapp_number)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp"
            className="text-muted-foreground hover:text-foreground"
          >
            <MessageCircle className="h-5 w-5" />
          </a>
        )}
      </div>
    ) : null,
  };

  return (
    <div
      className={cn("mx-auto min-h-screen max-w-lg pb-28", fontOption?.className)}
      style={{
        ...getBrandStyle(business.theme_color),
        ...(fontOption ? { fontFamily: fontOption.cssVar } : undefined),
        ...(business.background_color ? { backgroundColor: business.background_color } : undefined),
      }}
    >
      {business.cover_image_url && (
        <div className="h-36 w-full overflow-hidden bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element -- arbitrary user-entered URL, not restricted to next/image's allowlisted domains */}
          <img src={business.cover_image_url} alt="" className="h-full w-full object-cover" />
        </div>
      )}

      <header className={cn("border-b px-4 pb-6", business.cover_image_url ? "pt-0" : "pt-6")}>
        {business.logo_url && (
          <Image
            src={business.logo_url}
            alt={business.name}
            width={96}
            height={96}
            className={cn(
              "h-24 w-24 rounded-full border-4 border-background object-cover shadow-md",
              business.cover_image_url ? "-mt-12 mb-3" : "mb-3"
            )}
          />
        )}
        <h1 className="text-xl font-semibold">{business.name}</h1>
        {business.category && <p className="text-xs text-muted-foreground">{business.category}</p>}
        <p className="text-sm font-medium" style={{ color: accentColor }}>
          {getCatalogLabel(business)}
        </p>
        {sections.filter((s) => s.visible).map((s) => <span key={s.id}>{sectionContent[s.id]}</span>)}
      </header>

      <main className="space-y-6 px-4 py-6">
        {isEmpty ? (
          <p className="text-sm text-muted-foreground">
            Henüz {business.business_type === "barber" ? "hizmet" : "ürün"} eklenmemiş.
          </p>
        ) : categories.length === 0 ? (
          <CategoryGroup
            category={null}
            items={uncategorized}
            businessType={business.business_type}
            businessId={business.id}
          />
        ) : (
          <CategoryBrowser
            categories={categories}
            items={items}
            uncategorized={uncategorized}
            businessType={business.business_type}
            businessId={business.id}
            accentColor={accentColor}
          />
        )}
      </main>

      <BookingButton business={business} items={items} staff={staff} />

      {business.customer_ai_enabled && business.plan === "pro" && (
        <CustomerAssistantWidget
          businessId={business.id}
          catalogLabel={getCatalogLabel(business)}
          accentColor={accentColor}
        />
      )}
    </div>
  );
}
