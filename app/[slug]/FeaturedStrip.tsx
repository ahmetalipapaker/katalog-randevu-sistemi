"use client";

import { Star } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { logContentView } from "@/lib/actions/public-tracking";
import type { ServiceOrItem } from "@/lib/types/database";

interface FeaturedStripProps {
  items: ServiceOrItem[];
  businessId: string;
  onSelect?: (item: ServiceOrItem) => void;
}

export function scrollToPublicItem(itemId: string) {
  const el = document.getElementById(`pitem-${itemId}`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add("ring-2", "ring-primary");
  window.setTimeout(() => el.classList.remove("ring-2", "ring-primary"), 1600);
}

// "Öne Çıkanlar": items the owner starred, shown above the catalog while
// they also stay in their own category.
export function FeaturedStrip({ items, businessId, onSelect }: FeaturedStripProps) {
  if (items.length === 0) return null;

  function select(item: ServiceOrItem) {
    logContentView(businessId, "item", item.id).catch(() => {});
    if (onSelect) onSelect(item);
    else scrollToPublicItem(item.id);
  }

  return (
    <section aria-labelledby="featured-heading" className="space-y-2">
      <h3 id="featured-heading" className="flex items-center gap-1.5 text-sm font-semibold">
        <Star className="h-4 w-4 text-primary" fill="currentColor" aria-hidden />
        Öne Çıkanlar
      </h3>
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((item) => {
          const onSale = item.sale_price != null && item.sale_price < item.price;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => select(item)}
              className="relative w-36 shrink-0 snap-start overflow-hidden rounded-2xl border bg-card text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:hover:translate-y-0"
            >
              {item.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- arbitrary stored URL
                <img src={item.image_url} alt="" className="h-24 w-full object-cover" />
              ) : (
                <div className="flex h-24 w-full items-center justify-center bg-accent text-accent-foreground">
                  <Star className="h-6 w-6 opacity-40" aria-hidden />
                </div>
              )}
              {onSale && (
                <span className="absolute left-2 top-2 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                  Fırsat
                </span>
              )}
              <div className="space-y-0.5 p-2.5">
                <p className="line-clamp-2 text-sm font-medium leading-snug">{item.name}</p>
                <p className="text-sm">
                  {onSale ? (
                    <>
                      <span className="mr-1 text-xs text-muted-foreground line-through">{formatPrice(item.price)}</span>
                      <span className="font-semibold text-primary">{formatPrice(item.sale_price!)}</span>
                    </>
                  ) : (
                    <span className="font-semibold text-primary">{formatPrice(item.price)}</span>
                  )}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
