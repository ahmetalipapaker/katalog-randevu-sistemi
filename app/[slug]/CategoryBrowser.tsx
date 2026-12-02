"use client";

import { useState } from "react";
import { ChevronLeft, ImageOff } from "lucide-react";
import { ItemCard } from "./ItemCard";
import { logContentView } from "@/lib/actions/public-tracking";
import type { BusinessType, Category, ServiceOrItem } from "@/lib/types/database";

interface CategoryBrowserProps {
  categories: Category[];
  items: ServiceOrItem[];
  uncategorized: ServiceOrItem[];
  businessType: BusinessType;
  businessId: string;
  accentColor?: string;
}

const UNCATEGORIZED_ID = "__uncategorized__";

export function CategoryBrowser({
  categories,
  items,
  uncategorized,
  businessType,
  businessId,
  accentColor,
}: CategoryBrowserProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const tiles = [
    ...categories.map((c) => ({ id: c.id, name: c.name, image_url: c.image_url })),
    ...(uncategorized.length > 0 ? [{ id: UNCATEGORIZED_ID, name: "Diğer", image_url: null }] : []),
  ];

  function selectTile(tileId: string) {
    setSelectedId(tileId);
    const targetId = tileId === UNCATEGORIZED_ID ? null : tileId;
    logContentView(businessId, "category", targetId).catch(() => {});
  }

  if (selectedId === null) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            onClick={() => selectTile(tile.id)}
            className="overflow-hidden rounded-lg border text-left shadow-sm transition-all hover:shadow-md active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="aspect-square w-full bg-muted">
              {tile.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- arbitrary stored URL, not next/image's allowlisted domains
                <img src={tile.image_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-muted-foreground/50">
                  <ImageOff className="h-6 w-6" aria-hidden="true" />
                </div>
              )}
            </div>
            <p className="px-2 py-2 text-center text-sm font-medium">{tile.name}</p>
          </button>
        ))}
      </div>
    );
  }

  const selectedTile = tiles.find((t) => t.id === selectedId);
  const visibleItems =
    selectedId === UNCATEGORIZED_ID ? uncategorized : items.filter((i) => i.category_id === selectedId);

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => setSelectedId(null)}
        className="flex items-center gap-1 rounded-md text-sm font-medium transition-colors hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={accentColor ? { color: accentColor } : undefined}
      >
        <ChevronLeft className="h-4 w-4" />
        Kategorilere Dön
      </button>
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{selectedTile?.name}</h2>
      <div className="space-y-3">
        {visibleItems.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Bu kategoride henüz {businessType === "barber" ? "hizmet" : "ürün"} yok.
          </p>
        )}
        {visibleItems.map((item) => (
          <ItemCard key={item.id} item={item} businessType={businessType} businessId={businessId} />
        ))}
      </div>
    </div>
  );
}
