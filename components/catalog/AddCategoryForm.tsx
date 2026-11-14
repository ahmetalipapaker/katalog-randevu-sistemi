"use client";

import { useActionState } from "react";
import { createCategory, type CatalogActionState } from "@/lib/actions/catalog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const initialState: CatalogActionState = { error: null };

export function AddCategoryForm({ businessId }: { businessId: string }) {
  const createWithBusiness = createCategory.bind(null, businessId);
  const [state, formAction, pending] = useActionState(createWithBusiness, initialState);

  return (
    <form action={formAction} className="flex items-start gap-2">
      <div>
        <Input name="name" placeholder="Yeni kategori adı" required className="w-56" />
        {state.error && <p className="mt-1 text-xs text-destructive">{state.error}</p>}
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Ekleniyor..." : "Kategori Ekle"}
      </Button>
    </form>
  );
}
