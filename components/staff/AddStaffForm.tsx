"use client";

import { useActionState } from "react";
import { createStaffMember, type StaffActionState } from "@/lib/actions/staff";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const initialState: StaffActionState = { error: null };

export function AddStaffForm({ businessId }: { businessId: string }) {
  const createWithBusiness = createStaffMember.bind(null, businessId);
  const [state, formAction, pending] = useActionState(createWithBusiness, initialState);

  return (
    <form action={formAction} className="flex items-start gap-2">
      <div>
        <Input name="name" placeholder="Çalışan adı" required className="w-56" />
        {state.error && <p className="mt-1 text-xs text-destructive">{state.error}</p>}
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Ekleniyor..." : "Çalışan Ekle"}
      </Button>
    </form>
  );
}
