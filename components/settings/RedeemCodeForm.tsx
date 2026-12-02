"use client";

import { useActionState } from "react";
import { redeemPromoCode, type RedeemCodeState } from "@/lib/actions/promo-codes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { BusinessPlan } from "@/lib/types/database";

const PLAN_LABELS: Record<BusinessPlan, string> = {
  deneme: "Deneme",
  temel: "Temel",
  pro: "Pro",
};

const initialState: RedeemCodeState = { error: null };

export function RedeemCodeForm({ businessId }: { businessId: string }) {
  const action = redeemPromoCode.bind(null, businessId);
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <details className="mt-4 rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium text-muted-foreground">Kod Kullan</summary>
      <form action={formAction} className="mt-3 space-y-3">
        <div className="space-y-1">
          <Label htmlFor="code">Kod</Label>
          <Input id="code" name="code" placeholder="Elindeki kodu yaz" required />
        </div>
        {state.error && <p className="text-xs text-destructive">{state.error}</p>}
        {state.grantedPlan && (
          <p className="text-xs text-green-600">
            {PLAN_LABELS[state.grantedPlan]} planına geçtin.
          </p>
        )}
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending ? "Kontrol ediliyor..." : "Kodu Kullan"}
        </Button>
      </form>
    </details>
  );
}
