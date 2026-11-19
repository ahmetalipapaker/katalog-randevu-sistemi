"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { BusinessPlan } from "@/lib/types/database";

export interface RedeemCodeState {
  error: string | null;
  grantedPlan?: BusinessPlan | null;
}

const PLAN_LABELS: Record<BusinessPlan, string> = {
  deneme: "Deneme",
  temel: "Temel",
  pro: "Pro",
};

export async function redeemPromoCode(
  businessId: string,
  _prevState: RedeemCodeState,
  formData: FormData
): Promise<RedeemCodeState> {
  const code = (formData.get("code") as string)?.trim();
  if (!code) {
    return { error: "Bir kod gir." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("redeem_promo_code", {
    p_business_id: businessId,
    p_code: code,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard", "layout");
  return { error: null, grantedPlan: data as BusinessPlan };
}

export { PLAN_LABELS };
