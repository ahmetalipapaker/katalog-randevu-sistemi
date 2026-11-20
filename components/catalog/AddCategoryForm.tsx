"use client";

import { useActionState } from "react";
import { createCategory, type CatalogActionState } from "@/lib/actions/catalog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ImageUploadField } from "@/components/settings/ImageUploadField";

const initialState: CatalogActionState = { error: null };

export function AddCategoryForm({ businessId }: { businessId: string }) {
  const createWithBusiness = createCategory.bind(null, businessId);
  const [state, formAction, pending] = useActionState(createWithBusiness, initialState);

  return (
    <form action={formAction} className="flex flex-wrap items-start gap-3">
      <div className="space-y-1">
        <Input name="name" placeholder="Yeni kategori adı" required className="w-full sm:w-56" />
        {state.error && <p className="text-xs text-destructive">{state.error}</p>}
      </div>
      <ImageUploadField
        label="Görsel (isteğe bağlı)"
        fieldName="image_file"
        initialUrl={null}
        aspect={1}
        previewClassName="h-16 w-16 rounded-md object-cover"
      />
      <Button type="submit" disabled={pending}>
        {pending ? "Ekleniyor..." : "Kategori Ekle"}
      </Button>
    </form>
  );
}
