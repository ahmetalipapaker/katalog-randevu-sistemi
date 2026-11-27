"use client";

import { useActionState } from "react";
import { createBusiness, type BusinessActionState } from "@/lib/actions/business";
import { CATEGORY_PRESETS } from "@/lib/business-categories";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardFooter } from "@/components/ui/card";

const initialState: BusinessActionState = { error: null };

export function CreateBusinessForm() {
  const [state, formAction, pending] = useActionState(createBusiness, initialState);

  return (
    <Card>
      <form action={formAction}>
        <CardContent className="space-y-4 pt-6">
          <div className="space-y-2">
            <Label htmlFor="name">İşletme Adı</Label>
            <Input id="name" name="name" required placeholder="Örn: Keyif Kahve" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="slug">Link (slug)</Label>
            <Input id="slug" name="slug" placeholder="keyif-kahve" />
            <p className="text-xs text-muted-foreground">
              Boş bırakılırsa işletme adından otomatik oluşturulur. Yayınlandıktan sonra değiştirilemez.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="category">İşletme Kategorisi</Label>
            <select
              id="category"
              name="category"
              required
              defaultValue={CATEGORY_PRESETS[0].value}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {CATEGORY_PRESETS.map((preset) => (
                <option key={preset.value} value={preset.value}>
                  {preset.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">
              Bu seçim, randevu mu yoksa masa/yer rezervasyonu mu alacağınızı ve ekrandaki yazıları belirler —
              sonradan Ayarlar&apos;dan ince ayar yapabilirsiniz.
            </p>
          </div>
          {state.error && <p className="text-sm text-destructive">{state.error}</p>}
        </CardContent>
        <CardFooter>
          <Button type="submit" disabled={pending}>
            {pending ? "Oluşturuluyor..." : "İşletmeyi Oluştur"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
