"use client";

import { useActionState } from "react";
import Link from "next/link";
import { requestPasswordReset, type ResetRequestState } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const initialState: ResetRequestState = { error: null };

export default function ForgotPasswordPage() {
  const [state, formAction, pending] = useActionState(requestPasswordReset, initialState);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Şifremi Unuttum</CardTitle>
        <CardDescription>E-posta adresini gir, sana bir şifre sıfırlama linki gönderelim.</CardDescription>
      </CardHeader>
      <form action={formAction}>
        <CardContent className="space-y-4">
          {state.sent ? (
            <p className="rounded-md bg-secondary px-3 py-2 text-sm text-secondary-foreground">
              Hesabınla eşleşen bir e-posta varsa, birkaç dakika içinde şifre sıfırlama linki gelecek (spam
              klasörünü de kontrol et).
            </p>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="email">E-posta</Label>
              <Input id="email" name="email" type="email" required autoComplete="email" />
            </div>
          )}
          {state.error && <p className="text-sm text-destructive">{state.error}</p>}
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          {!state.sent && (
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? "Gönderiliyor..." : "Sıfırlama Linki Gönder"}
            </Button>
          )}
          <p className="text-sm text-muted-foreground">
            <Link href="/login" className="underline">
              Girişe dön
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
