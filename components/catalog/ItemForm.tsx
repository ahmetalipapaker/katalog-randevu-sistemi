"use client";

import { useActionState, useEffect, useState } from "react";
import { createItem, updateItem, type CatalogActionState } from "@/lib/actions/catalog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ImageUploadField } from "@/components/settings/ImageUploadField";
import type { BusinessType, ServiceOrItem } from "@/lib/types/database";

const initialState: CatalogActionState = { error: null };

interface ItemFormProps {
  businessId: string;
  categoryId: string | null;
  businessType: BusinessType;
  item?: ServiceOrItem;
  onDone?: () => void;
}

export function ItemForm({ businessId, categoryId, businessType, item, onDone }: ItemFormProps) {
  const isEditing = Boolean(item);
  const boundAction = isEditing
    ? updateItem.bind(null, businessId, item!.id)
    : createItem.bind(null, businessId, categoryId);

  const [state, formAction, pending] = useActionState(boundAction, initialState);
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const fieldId = item?.id ?? "new";

  useEffect(() => {
    if (submittedOnce && !pending && !state.error) {
      onDone?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submittedOnce, pending, state.error]);

  return (
    <form
      action={(formData) => {
        setSubmittedOnce(true);
        return formAction(formData);
      }}
      className="space-y-3 rounded-md border bg-muted/20 p-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`name-${fieldId}`}>Ad</Label>
          <Input id={`name-${fieldId}`} name="name" required defaultValue={item?.name} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`price-${fieldId}`}>Fiyat</Label>
          <Input
            id={`price-${fieldId}`}
            name="price"
            type="number"
            step="0.01"
            min="0"
            required
            defaultValue={item?.price}
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor={`sale-${fieldId}`}>Kampanya fiyatı (isteğe bağlı)</Label>
        <Input
          id={`sale-${fieldId}`}
          name="sale_price"
          type="number"
          step="0.01"
          min="0"
          defaultValue={item?.sale_price ?? ""}
          placeholder="Boş bırakırsan kampanya yok"
        />
        <p className="text-xs text-muted-foreground">
          Doldurursan müşteri sayfasında eski fiyatın üstü çizilir ve &quot;Fırsat&quot; etiketi çıkar.
        </p>
      </div>

      <div className="space-y-1">
        <Label htmlFor={`description-${fieldId}`}>Açıklama</Label>
        <Textarea id={`description-${fieldId}`} name="description" defaultValue={item?.description ?? ""} rows={2} />
      </div>

      <ImageUploadField
        label="Görsel"
        fieldName="image_file"
        initialUrl={item?.image_url ?? null}
        aspect={4 / 3}
        previewClassName="h-24 w-32 rounded-md object-cover"
      />

      {businessType === "barber" && (
        <div className="space-y-1">
          <Label htmlFor={`duration-${fieldId}`}>Süre (dakika)</Label>
          <Input
            id={`duration-${fieldId}`}
            name="duration_minutes"
            type="number"
            min="5"
            step="5"
            defaultValue={item?.duration_minutes ?? ""}
            placeholder="Örn: 30"
          />
          <p className="text-xs text-muted-foreground">Bu süre boyunca aynı saate başka randevu alınmaz.</p>
        </div>
      )}

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="is_active"
          defaultChecked={item?.is_active ?? true}
          className="h-4 w-4 rounded border-input"
        />
        Müşterilere görünsün (aktif)
      </label>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="is_featured"
          defaultChecked={item?.is_featured === true}
          className="h-4 w-4 rounded border-input"
        />
        ⭐ Öne çıkar (müşteri sayfasının en üstünde görünsün)
      </label>

      {state.error && <p className="text-sm text-destructive">{state.error}</p>}

      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Kaydediliyor..." : isEditing ? "Güncelle" : "Ekle"}
        </Button>
        {onDone && (
          <Button type="button" size="sm" variant="ghost" onClick={onDone}>
            Vazgeç
          </Button>
        )}
      </div>
    </form>
  );
}
