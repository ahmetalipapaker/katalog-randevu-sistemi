"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteBusinessMedia } from "@/lib/storage";

export interface AuthActionState {
  error: string | null;
}

export interface ResetRequestState {
  error: string | null;
  sent?: boolean;
}

async function getOrigin() {
  const headersList = await headers();
  const host = headersList.get("host")!;
  const protocol = host.startsWith("localhost") ? "http" : "https";
  return `${protocol}://${host}`;
}

export async function signIn(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    if (error.message === "Email not confirmed") {
      return { error: "E-postanı henüz onaylamamışsın. Gelen kutuna (ve spam'e) gelen onay linkine tıklayıp tekrar dene." };
    }
    return { error: error.message };
  }

  redirect("/dashboard");
}

export async function signUp(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const confirmPassword = formData.get("confirm_password") as string;

  if (password !== confirmPassword) {
    return { error: "Girdiğin iki şifre birbiriyle uyuşmuyor." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({ email, password });

  if (error) {
    return { error: error.message };
  }

  redirect("/login?registered=true");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestPasswordReset(
  _prevState: ResetRequestState,
  formData: FormData
): Promise<ResetRequestState> {
  const email = (formData.get("email") as string)?.trim();
  if (!email) {
    return { error: "E-posta adresini gir." };
  }

  const supabase = await createClient();
  const origin = await getOrigin();

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/sifre-sifirla`,
  });
  if (error) {
    console.error("resetPasswordForEmail failed:", error.message);
  }

  // Always show the same "check your inbox" message, whether or not the
  // email is registered — Supabase itself doesn't error on an unknown
  // email, so this also avoids revealing which accounts exist.
  return { error: null, sent: true };
}

export async function updatePassword(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const password = formData.get("password") as string;
  const confirmPassword = formData.get("confirm_password") as string;

  if (password !== confirmPassword) {
    return { error: "Girdiğin iki şifre birbiriyle uyuşmuyor." };
  }
  if (password.length < 6) {
    return { error: "Şifre en az 6 karakter olmalı." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    return { error: error.message };
  }

  redirect("/dashboard");
}

export async function deleteAccount(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const confirmEmail = (formData.get("confirm_email") as string)?.trim().toLowerCase();
  if (confirmEmail !== user.email?.toLowerCase()) {
    return { error: "Silmek için e-posta adresini tam olarak yazmalısın." };
  }

  const { data: owned } = await supabase.from("businesses").select("id").eq("owner_id", user.id).maybeSingle();
  if (owned) {
    await deleteBusinessMedia(owned.id);
  }

  const admin = createAdminClient();
  // Deleting the auth user cascades (on delete cascade) to the businesses
  // row and everything under it — categories, items, appointments, staff.
  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) {
    return { error: deleteError.message };
  }

  await supabase.auth.signOut();
  redirect("/login");
}
