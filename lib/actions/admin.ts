"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { BusinessPlan } from "@/lib/types/database";

export interface AdminPlanSwitchState {
  error: string | null;
  success?: boolean;
}

const VALID_PLANS: BusinessPlan[] = ["deneme", "temel", "pro"];

export async function switchPlanWithAdminCode(
  businessId: string,
  _prevState: AdminPlanSwitchState,
  formData: FormData
): Promise<AdminPlanSwitchState> {
  const code = (formData.get("admin_code") as string)?.trim();
  const plan = formData.get("plan") as string;

  if (!code || !process.env.ADMIN_TEST_CODE || code !== process.env.ADMIN_TEST_CODE) {
    return { error: "Kod yanlış." };
  }
  if (!VALID_PLANS.includes(plan as BusinessPlan)) {
    return { error: "Geçerli bir plan seçin." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Giriş yapmalısın." };

  const { data: owned } = await supabase
    .from("businesses")
    .select("owner_id")
    .eq("id", businessId)
    .maybeSingle();
  if (!owned || owned.owner_id !== user.id) {
    return { error: "Bu işletme üzerinde yetkin yok." };
  }

  const update: { plan: BusinessPlan; trial_ends_at?: string } = { plan: plan as BusinessPlan };
  if (plan === "deneme") {
    update.trial_ends_at = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  }

  const { error } = await supabase.from("businesses").update(update).eq("id", businessId);
  if (error) return { error: error.message };

  revalidatePath("/dashboard", "layout");
  return { error: null, success: true };
}
