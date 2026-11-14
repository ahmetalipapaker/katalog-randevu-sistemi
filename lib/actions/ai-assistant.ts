"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentBusiness } from "@/lib/data/business";
import { getCategories, getItems } from "@/lib/data/catalog";
import { runCatalogAssistant, DAILY_MESSAGE_LIMIT } from "@/lib/ai/catalog-assistant";
import type { AssistantMessage, AssistantProposedAction } from "@/lib/ai/catalog-assistant";
import type { ServiceOrItemUpdate } from "@/lib/types/database";

export async function sendAssistantMessage(
  history: AssistantMessage[],
  message: string
): Promise<{ reply: string; proposals: AssistantProposedAction[] } | { error: string }> {
  const business = await getCurrentBusiness();
  if (!business) return { error: "İşletme bulunamadı." };

  const trimmed = message.trim();
  if (!trimmed) return { error: "Mesaj boş olamaz." };

  const supabase = await createClient();
  const { data: allowed, error: usageError } = await supabase.rpc("increment_ai_usage", {
    p_business_id: business.id,
    p_daily_limit: DAILY_MESSAGE_LIMIT,
  });
  if (usageError) return { error: "AI asistana ulaşılamadı, lütfen tekrar dene." };
  if (!allowed) {
    return {
      error: `Bugünkü AI asistan mesaj limitine ulaştın (${DAILY_MESSAGE_LIMIT}/gün). Yarın tekrar deneyebilirsin.`,
    };
  }

  const [categories, items] = await Promise.all([getCategories(business.id), getItems(business.id)]);

  try {
    return await runCatalogAssistant({ business, categories, items, history, message: trimmed });
  } catch (err) {
    console.error("AI assistant error:", err);
    return { error: "AI asistana ulaşılamadı, lütfen tekrar dene." };
  }
}

export async function applyProposedAction(
  action: AssistantProposedAction
): Promise<{ error: string | null }> {
  const business = await getCurrentBusiness();
  if (!business) return { error: "İşletme bulunamadı." };

  const supabase = await createClient();

  switch (action.kind) {
    case "update_item": {
      const { name, description, price, is_active } = action.changes;
      const update: ServiceOrItemUpdate = {};
      if (name !== undefined) update.name = name;
      if (description !== undefined) update.description = description;
      if (price !== undefined) update.price = price;
      if (is_active !== undefined) update.is_active = is_active;
      if (Object.keys(update).length === 0) return { error: null };

      const { error } = await supabase
        .from("services_or_items")
        .update(update)
        .eq("id", action.itemId)
        .eq("business_id", business.id);
      if (error) return { error: error.message };
      break;
    }
    case "create_item": {
      let categoryId: string | null = null;
      if (action.categoryId) {
        const { data: ownedCategory } = await supabase
          .from("categories")
          .select("id")
          .eq("id", action.categoryId)
          .eq("business_id", business.id)
          .maybeSingle();
        categoryId = ownedCategory?.id ?? null;
      }

      const { error } = await supabase.from("services_or_items").insert({
        business_id: business.id,
        category_id: categoryId,
        name: action.name,
        description: action.description,
        price: action.price,
        is_active: true,
      });
      if (error) return { error: error.message };
      break;
    }
    case "delete_item": {
      const { error } = await supabase
        .from("services_or_items")
        .delete()
        .eq("id", action.itemId)
        .eq("business_id", business.id);
      if (error) return { error: error.message };
      break;
    }
    case "create_category": {
      const { error } = await supabase
        .from("categories")
        .insert({ business_id: business.id, name: action.name, sort_order: 0 });
      if (error) return { error: error.message };
      break;
    }
    case "rename_category": {
      const { error } = await supabase
        .from("categories")
        .update({ name: action.newName })
        .eq("id", action.categoryId)
        .eq("business_id", business.id);
      if (error) return { error: error.message };
      break;
    }
  }

  revalidatePath("/dashboard/catalog");
  revalidatePath("/dashboard/asistan");
  return { error: null };
}
