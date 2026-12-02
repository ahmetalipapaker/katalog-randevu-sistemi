"use client";

import { useState } from "react";
import Image from "next/image";
import { deleteItem } from "@/lib/actions/catalog";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/utils";
import { ItemForm } from "./ItemForm";
import type { BusinessType, ServiceOrItem } from "@/lib/types/database";

export function ItemRow({ item, businessType }: { item: ServiceOrItem; businessType: BusinessType }) {
  const [isEditing, setIsEditing] = useState(false);
  const deleteWithId = deleteItem.bind(null, item.id);

  if (isEditing) {
    return (
      <div className="px-4 py-3">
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
    <div className="flex items-center justify-between gap-4 px-4 py-3">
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
          <div className="flex items-center gap-2">
            <p className="font-medium">{item.name}</p>
            {!item.is_active && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Pasif</span>
            )}
          </div>
          {item.description && <p className="text-sm text-muted-foreground">{item.description}</p>}
          <p className="text-sm text-muted-foreground">
            {formatPrice(item.price)}
            {item.duration_minutes ? ` · ${item.duration_minutes} dk` : ""}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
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
  );
}
