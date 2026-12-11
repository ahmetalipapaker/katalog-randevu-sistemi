"use client";

import { useState } from "react";
import { ChevronLeft, ImageOff } from "lucide-react";
import { ItemCard } from "./ItemCard";
import { FeaturedStrip, scrollToPublicItem } from "./FeaturedStrip";
import { logContentView } from "@/lib/actions/public-tracking";
import { cn } from "@/lib/utils";
import type { BusinessType, Category, ServiceOrItem } from "@/lib/types/database";

interface CategoryBrowserProps {
  categories: Category[];
  items: ServiceOrItem[];
  uncategorized: ServiceOrItem[];
  businessType: BusinessType;
  businessId: string;
  likeCounts: Record<string, number>;
  popularIds: string[];
  featured: ServiceOrItem[];
}

const UNCATEGORIZED_ID = "__uncategorized__";
const MAX_STAGGERED = 8;

export function CategoryBrowser({
  categories,
  items,
  uncategorized,
  businessType,
  businessId,
  likeCounts,
  popularIds,
  featured,
}: CategoryBrowserProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const noun = businessType === "barber" ? "hizmet" : "ürün";

  const tiles = [
    ...categories.map((c) => ({
      id: c.id,
      name: c.name,
      image_url: c.image_url,
      count: items.filter((i) => i.category_id === c.id).length,
    })),
    ...(uncategorized.length > 0
      ? [{ id: UNCATEGORIZED_ID, name: "Diğer", image_url: null, count: uncategorized.length }]
      : []),
  ];

  function selectTile(tileId: string) {
    setSelectedId(tileId);
    window.scrollTo({ top: document.getElementById("catalog")?.offsetTop ?? 0, behavior: "smooth" });
    const targetId = tileId === UNCATEGORIZED_ID ? null : tileId;
    logContentView(businessId, "category", targetId).catch(() => {});
  }

  function openFeatured(item: ServiceOrItem) {
    setSelectedId(item.category_id ?? UNCATEGORIZED_ID);
    window.setTimeout(() => scrollToPublicItem(item.id), 80);
  }

  if (selectedId === null) {
    return (
      <div className="space-y-5">
      <FeaturedStrip items={featured} businessId={businessId} onSelect={openFeatured} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map((tile, i) => (
          <button
            key={tile.id}
            type="button"
            onClick={() => selectTile(tile.id)}
            className="fade-up group relative aspect-[4/5] overflow-hidden rounded-2xl bg-muted text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:hover:translate-y-0"
            style={{ animationDelay: `${Math.min(i, MAX_STAGGERED) * 50}ms` }}
          >
            {tile.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- arbitrary stored URL, not next/image's allowlisted domains
              <img
                src={tile.image_url}
                alt=""
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/40">
                <ImageOff className="h-7 w-7" aria-hidden="true" />
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-3 pt-10 text-white">
              <p className="font-medium leading-tight">{tile.name}</p>
              <p className="text-xs text-white/80">
                {tile.count} {noun}
              </p>
            </div>
          </button>
        ))}
      </div>
      </div>
    );
  }

  const visibleItems =
    selectedId === UNCATEGORIZED_ID ? uncategorized : items.filter((i) => i.category_id === selectedId);

  return (
    <div className="space-y-3">
      <div className="sticky top-0 z-10 -mx-4 flex items-center gap-2 bg-[var(--page-bg)] px-4 py-2">
        <button
          type="button"
          onClick={() => setSelectedId(null)}
          aria-label="Kategorilere dön"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-card text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tiles.map((tile) => (
            <button
              key={tile.id}
              type="button"
              onClick={() => selectTile(tile.id)}
              aria-current={tile.id === selectedId ? "true" : undefined}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                tile.id === selectedId
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              {tile.name}
            </button>
          ))}
        </div>
      </div>

      <div key={selectedId} className="space-y-3">
        {visibleItems.length === 0 && (
          <p className="text-sm text-muted-foreground">Bu kategoride henüz {noun} yok.</p>
        )}
        {visibleItems.map((item, i) => (
          <div key={item.id} className="fade-up" style={{ animationDelay: `${Math.min(i, MAX_STAGGERED) * 40}ms` }}>
            <ItemCard
              item={item}
              businessType={businessType}
              businessId={businessId}
              likeCount={likeCounts[item.id] ?? 0}
              isPopular={popularIds.includes(item.id)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
