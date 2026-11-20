"use client";

import { useActionState } from "react";
import { deleteBusiness, type BusinessActionState } from "@/lib/actions/business";
import { deleteAccount, type AuthActionState } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialBusinessState: BusinessActionState = { error: null };
const initialAccountState: AuthActionState = { error: null };

export function DangerZone({
  businessId,
  businessSlug,
  userEmail,
}: {
  businessId: string | null;
  businessSlug: string | null;
  userEmail: string;
}) {
  return (
    <div className="space-y-4 rounded-lg border border-destructive/40 p-4">
      <h2 className="text-sm font-semibold text-destructive">Hesap Düzenleme</h2>

      {businessId && businessSlug && (
        <DeleteBusinessForm businessId={businessId} businessSlug={businessSlug} />
      )}

      <DeleteAccountForm userEmail={userEmail} />
    </div>
  );
}

function DeleteBusinessForm({ businessId, businessSlug }: { businessId: string; businessSlug: string }) {
  const action = deleteBusiness.bind(null, businessId);
  const [state, formAction, isPending] = useActionState(action, initialBusinessState);

  return (
    <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium">İşletmeyi Sil</summary>
      <form action={formAction} className="mt-3 space-y-3">
        <p className="text-xs text-muted-foreground">
          İşletmen, kataloğun, randevuların ve müşterilerinin gördüğü sayfa (/{businessSlug}) kalıcı olarak silinir.
          Giriş hesabın kalır, istersen yeni bir işletme oluşturabilirsin.
        </p>
        <div className="space-y-1">
          <Label htmlFor="confirm_slug">Onaylamak için şunu yaz: {businessSlug}</Label>
          <Input id="confirm_slug" name="confirm_slug" placeholder={businessSlug} required />
        </div>
        {state.error && <p className="text-xs text-destructive">{state.error}</p>}
        <Button type="submit" variant="destructive" size="sm" disabled={isPending}>
          {isPending ? "Siliniyor..." : "İşletmeyi Kalıcı Olarak Sil"}
        </Button>
      </form>
    </details>
  );
}

function DeleteAccountForm({ userEmail }: { userEmail: string }) {
  const [state, formAction, isPending] = useActionState(deleteAccount, initialAccountState);

  return (
    <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium">Hesabımı Tamamen Sil</summary>
      <form action={formAction} className="mt-3 space-y-3">
        <p className="text-xs text-muted-foreground">
          Giriş hesabın, işletmen ve tüm verilerin kalıcı olarak silinir. Bu işlem geri alınamaz.
        </p>
        <div className="space-y-1">
          <Label htmlFor="confirm_email">Onaylamak için e-postanı yaz: {userEmail}</Label>
          <Input id="confirm_email" name="confirm_email" type="email" placeholder={userEmail} required />
        </div>
        {state.error && <p className="text-xs text-destructive">{state.error}</p>}
        <Button type="submit" variant="destructive" size="sm" disabled={isPending}>
          {isPending ? "Siliniyor..." : "Hesabı Kalıcı Olarak Sil"}
        </Button>
      </form>
    </details>
  );
}
