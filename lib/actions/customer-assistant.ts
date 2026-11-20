"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPublicCatalog } from "@/lib/data/public";
import { runCustomerAssistant, CUSTOMER_AI_DAILY_LIMIT } from "@/lib/ai/customer-assistant";
import type { CustomerAssistantMessage } from "@/lib/ai/customer-assistant";

export async function sendCustomerMessage(
  businessId: string,
  history: CustomerAssistantMessage[],
  message: string
): Promise<{ reply: string } | { error: string }> {
  const trimmed = message.trim();
  if (!trimmed) return { error: "Mesaj boş olamaz." };

  const supabase = await createClient();
  const { data: business } = await supabase
    .from("businesses")
    .select("*")
    .eq("id", businessId)
    .maybeSingle();

  if (!business || !business.customer_ai_enabled || business.plan !== "pro") {
    return { error: "Bu özellik şu anda kullanılamıyor." };
  }

  const { data: allowed, error: usageError } = await supabase.rpc("increment_customer_ai_usage", {
    p_business_id: businessId,
    p_daily_limit: CUSTOMER_AI_DAILY_LIMIT,
  });
  if (usageError) return { error: "Şu anda yanıt veremiyorum, lütfen daha sonra tekrar dene." };
  if (!allowed) return { error: "Bugünkü mesaj limitine ulaşıldı, yarın tekrar dene." };

  const { categories, items } = await getPublicCatalog(businessId);

  // Service-role read: item_reactions is owner-only under RLS (an
  // anonymous customer has no session), but we want the assistant to be
  // able to mention a genuinely popular item — only the item's name ever
  // reaches the prompt/customer, never the raw like/dislike counts.
  let popularItemHint: string | null = null;
  try {
    const admin = createAdminClient();
    const { data: reactions } = await admin
      .from("item_reactions")
      .select("item_id")
      .eq("business_id", businessId)
      .eq("reaction", "like");

    if (reactions && reactions.length > 0) {
      const counts = new Map<string, number>();
      for (const r of reactions) counts.set(r.item_id, (counts.get(r.item_id) ?? 0) + 1);
      const topItemId = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
      const topItem = items.find((i) => i.id === topItemId);
      if (topItem) popularItemHint = `müşterilerimiz en çok "${topItem.name}" ürününü/hizmetini seviyor`;
    }
  } catch {
    // Best-effort hint only — never block the chat over this.
  }

  try {
    const reply = await runCustomerAssistant({
      business,
      categories,
      items,
      history,
      message: trimmed,
      popularItemHint,
    });
    return { reply };
  } catch (err) {
    console.error("Customer assistant error:", err);
    return { error: "Şu anda yanıt veremiyorum, lütfen daha sonra tekrar dene." };
  }
}
