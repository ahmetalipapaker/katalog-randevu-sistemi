"use client";

import { useActionState, useState } from "react";
import { switchPlanWithAdminCode, type AdminPlanSwitchState } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { BusinessPlan } from "@/lib/types/database";

const PLAN_OPTIONS: { id: BusinessPlan; label: string }[] = [
  { id: "deneme", label: "Deneme" },
  { id: "temel", label: "Temel" },
  { id: "pro", label: "Pro" },
];

const initialState: AdminPlanSwitchState = { error: null };

export function AdminPlanSwitcher({ businessId }: { businessId: string }) {
  const [plan, setPlan] = useState<BusinessPlan>("pro");
  const action = switchPlanWithAdminCode.bind(null, businessId);
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <details className="mt-4 rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium text-muted-foreground">Admin / Test Modu</summary>
      <form action={formAction} className="mt-3 space-y-3">
        <input type="hidden" name="plan" value={plan} />
        <div className="flex gap-2">
          {PLAN_OPTIONS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPlan(p.id)}
              className={cn(
                "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                plan === p.id ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="space-y-1">
          <Label htmlFor="admin_code">Admin Kodu</Label>
          <Input id="admin_code" name="admin_code" type="password" placeholder="••••••••" required />
        </div>
        {state.error && <p className="text-xs text-destructive">{state.error}</p>}
        {state.success && <p className="text-xs text-green-600">Plan güncellendi.</p>}
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending ? "Güncelleniyor..." : "Planı Değiştir"}
        </Button>
      </form>
    </details>
  );
}
