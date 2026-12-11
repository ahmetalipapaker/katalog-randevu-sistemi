"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, Star } from "lucide-react";
import { deleteItem, moveItem, setItemFeatured } from "@/lib/actions/catalog";
import { Button } from "@/components/ui/button";
import { cn, formatPrice } from "@/lib/utils";
import { ItemForm } from "./ItemForm";
import type { BusinessType, ServiceOrItem } from "@/lib/types/database";

interface ItemRowProps {
  item: ServiceOrItem;
  businessType: BusinessType;
  isFirst?: boolean;
  isLast?: boolean;
}

export function ItemRow({ item, businessType, isFirst = false, isLast = false }: ItemRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const deleteWithId = deleteItem.bind(null, item.id);
  const featured = item.is_featured === true;
  const onSale = item.sale_price != null && item.sale_price < item.price;

  function run(action: () => Promise<{ error: string | null }>) {
    setError(null);
    startTransition(async () => {
      const res = await action();
      if (res.error) setError(res.error);
    });
  }

  if (isEditing) {
    return (
      <div id={`item-${item.id}`} className="scroll-mt-24 px-4 py-3">
        <ItemForm
          businessId={item.business_id}
          categoryId={item.category_id}
          businessType={businessType}
          item={item}
          onDone={() => setIsEditing(false)}
        />
      </div>
    );
  }

  return (
    <div id={`item-${item.id}`} className="scroll-mt-24 px-4 py-3 target:bg-primary/5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex items-center gap-3">
          {item.image_url && (
            <Image
              src={item.image_url}
              alt=""
              width={56}
              height={56}
              unoptimized
              className="h-14 w-14 shrink-0 rounded-md object-cover"
            />
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium">{item.name}</p>
              {featured && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                  ⭐ Öne çıkan
                </span>
              )}
              {onSale && (
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-700">Fırsat</span>
              )}
              {!item.is_active && (
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Pasif</span>
              )}
            </div>
            {item.description && <p className="text-sm text-muted-foreground">{item.description}</p>}
            <p className="text-sm text-muted-foreground">
              {onSale ? (
                <>
                  <span className="line-through">{formatPrice(item.price)}</span>{" "}
                  <span className="font-medium text-foreground">{formatPrice(item.sale_price!)}</span>
                </>
              ) : (
                formatPrice(item.price)
              )}
              {item.duration_minutes ? ` · ${item.duration_minutes} dk` : ""}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => run(() => setItemFeatured(item.id, !featured))}
            aria-pressed={featured}
            title={featured ? "Öne çıkarmayı kaldır" : "Öne çıkar"}
            className={cn(featured && "text-amber-600 hover:text-amber-700")}
          >
            <Star className="h-4 w-4" fill={featured ? "currentColor" : "none"} />
            <span className="sr-only sm:not-sr-only sm:ml-1">{featured ? "Öne çıkan" : "Öne çıkar"}</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-8 w-8 px-0"
            disabled={pending || isFirst}
            onClick={() => run(() => moveItem(item.id, -1))}
            aria-label="Yukarı taşı"
            title="Yukarı taşı"
          >
            <ArrowUp className="h-4 w-4" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-8 w-8 px-0"
            disabled={pending || isLast}
            onClick={() => run(() => moveItem(item.id, 1))}
            aria-label="Aşağı taşı"
            title="Aşağı taşı"
          >
            <ArrowDown className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setIsEditing(true)}>
            Düzenle
          </Button>
          <form
            action={deleteWithId}
            onSubmit={(e) => {
              if (!confirm(`"${item.name}" silinsin mi?`)) e.preventDefault();
            }}
          >
            <Button type="submit" size="sm" variant="ghost" className="text-destructive hover:text-destructive">
              Sil
            </Button>
          </form>
        </div>
      </div>
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}
