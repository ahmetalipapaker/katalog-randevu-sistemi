"use client";

import { useActionState } from "react";
import { cancelAppointment, type CancelActionState } from "@/lib/actions/cancel-appointment";
import { Button } from "@/components/ui/button";

const initialState: CancelActionState = { error: null };

export function CancelButton({ appointmentId }: { appointmentId: string }) {
  const cancelWithId = cancelAppointment.bind(null, appointmentId);
  const [state, formAction, pending] = useActionState(cancelWithId, initialState);

  if (state.success) {
    return <p className="text-sm font-medium text-destructive">Randevunuz iptal edildi.</p>;
  }

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!confirm("Randevunuzu iptal etmek istediğinize emin misiniz?")) e.preventDefault();
      }}
    >
      <Button type="submit" variant="destructive" disabled={pending}>
        {pending ? "İptal ediliyor..." : "Randevuyu İptal Et"}
      </Button>
      {state.error && <p className="mt-2 text-sm text-destructive">{state.error}</p>}
    </form>
  );
}
