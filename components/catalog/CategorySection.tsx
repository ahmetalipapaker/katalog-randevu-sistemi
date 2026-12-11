"use client";

import { useActionState, useState, useTransition } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { updateCategory, deleteCategory, moveCategory, type CatalogActionState } from "@/lib/actions/catalog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ImageUploadField } from "@/components/settings/ImageUploadField";
import { ItemForm } from "./ItemForm";
import { ItemRow } from "./ItemRow";
import type { Category, ServiceOrItem, BusinessType } from "@/lib/types/database";

const initialState: CatalogActionState = { error: null };

async function noopAction(_prevState: CatalogActionState, _formData: FormData): Promise<CatalogActionState> {
  return { error: null };
}

interface CategorySectionProps {
  category: Category | null;
  items: ServiceOrItem[];
  businessId: string;
  businessType: BusinessType;
  isFirst?: boolean;
  isLast?: boolean;
}

export function CategorySection({
  category,
  items,
  businessId,
  businessType,
  isFirst = false,
  isLast = false,
}: CategorySectionProps) {
  const [movePending, startMove] = useTransition();
  const [isRenaming, setIsRenaming] = useState(false);
  const [isAddingItem, setIsAddingItem] = useState(false);

  const updateWithId = category ? updateCategory.bind(null, businessId, category.id) : noopAction;
  const [renameState, renameAction, renamePending] = useActionState(updateWithId, initialState);
  const deleteWithId = category ? deleteCategory.bind(null, category.id) : undefined;

  return (
    <div id={category ? `cat-${category.id}` : "cat-none"} className="scroll-mt-24 rounded-lg border">
      <div className="flex items-center justify-between border-b bg-muted/40 px-4 py-3">
        {isRenaming && category ? (
          <form
            action={async (formData) => {
              await renameAction(formData);
              setIsRenaming(false);
            }}
            className="flex items-center gap-3"
          >
            <Input name="name" defaultValue={category.name} className="h-8 w-48" autoFocus />
            <ImageUploadField
              label="Görsel"
              fieldName="image_file"
              initialUrl={category.image_url}
              aspect={1}
              previewClassName="h-12 w-12 rounded-md object-cover"
            />
            <Button type="submit" size="sm" disabled={renamePending}>
              Kaydet
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setIsRenaming(false)}>
              Vazgeç
            </Button>
            {renameState.error && <p className="text-xs text-destructive">{renameState.error}</p>}
          </form>
        ) : (
          <div className="flex items-center gap-2">
            {category?.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={category.image_url} alt="" className="h-8 w-8 rounded-md object-cover" />
            )}
            <h2 className="font-medium">{category ? category.name : "Kategorisiz"}</h2>
          </div>
        )}

        {category && !isRenaming && (
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              className="h-8 w-8 px-0"
              disabled={movePending || isFirst}
              onClick={() => startMove(async () => void (await moveCategory(category.id, -1)))}
              aria-label="Kategoriyi yukarı taşı"
              title="Kategoriyi yukarı taşı"
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-8 w-8 px-0"
              disabled={movePending || isLast}
              onClick={() => startMove(async () => void (await moveCategory(category.id, 1)))}
              aria-label="Kategoriyi aşağı taşı"
              title="Kategoriyi aşağı taşı"
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setIsRenaming(true)}>
              Yeniden Adlandır
            </Button>
            <form
              action={deleteWithId}
              onSubmit={(e) => {
                if (
                  !confirm(
                    "Bu kategoriyi silmek istediğinize emin misiniz? İçindeki ürünler kategorisiz kalır."
                  )
                ) {
                  e.preventDefault();
                }
              }}
            >
              <Button type="submit" size="sm" variant="ghost" className="text-destructive hover:text-destructive">
                Sil
              </Button>
            </form>
          </div>
        )}
      </div>

      <div className="divide-y">
        {items.map((item, index) => (
          <ItemRow
            key={item.id}
            item={item}
            businessType={businessType}
            isFirst={index === 0}
            isLast={index === items.length - 1}
          />
        ))}
        {items.length === 0 && !isAddingItem && (
          <p className="px-4 py-3 text-sm text-muted-foreground">Bu kategoride henüz ürün/hizmet yok.</p>
        )}
      </div>

      <div className="border-t px-4 py-3">
        {isAddingItem ? (
          <ItemForm
            businessId={businessId}
            categoryId={category ? category.id : null}
            businessType={businessType}
            onDone={() => setIsAddingItem(false)}
          />
        ) : (
          <Button size="sm" variant="outline" onClick={() => setIsAddingItem(true)}>
            + Ürün/Hizmet Ekle
          </Button>
        )}
      </div>
    </div>
  );
}
