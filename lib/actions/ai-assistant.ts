"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentBusiness } from "@/lib/data/business";
import { getCategories, getItems } from "@/lib/data/catalog";
import { runCatalogAssistant, getDailyMessageLimit } from "@/lib/ai/catalog-assistant";
import type { AssistantMessage, AssistantProposedAction } from "@/lib/ai/catalog-assistant";
import { uploadImage, ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/storage";
import type { ServiceOrItemUpdate } from "@/lib/types/database";

export async function sendAssistantMessage(
  history: AssistantMessage[],
  message: string,
  imageFile?: File
): Promise<{ reply: string; proposals: AssistantProposedAction[] } | { error: string }> {
  const business = await getCurrentBusiness();
  if (!business) return { error: "İşletme bulunamadı." };

  const trimmed = message.trim();
  if (!trimmed) return { error: "Mesaj boş olamaz." };

  let image: { data: string; mimeType: string } | undefined;
  if (imageFile && imageFile.size > 0) {
    if (!ALLOWED_IMAGE_TYPES[imageFile.type]) {
      return { error: "Sadece PNG, JPEG, WEBP veya GIF görsel yükleyebilirsiniz." };
    }
    if (imageFile.size > MAX_IMAGE_BYTES) {
      return { error: "Görsel en fazla 2 MB olabilir." };
    }
    const buffer = Buffer.from(await imageFile.arrayBuffer());
    image = { data: buffer.toString("base64"), mimeType: imageFile.type };
  }

  const dailyLimit = getDailyMessageLimit(business.plan);

  const supabase = await createClient();
  const { data: allowed, error: usageError } = await supabase.rpc("increment_ai_usage", {
    p_business_id: business.id,
    p_daily_limit: dailyLimit,
  });
  if (usageError) return { error: "AI asistana ulaşılamadı, lütfen tekrar dene." };
  if (!allowed) {
    return {
      error: `Bugünkü AI asistan mesaj limitine ulaştın (${dailyLimit}/gün). Yarın tekrar deneyebilirsin.`,
    };
  }

  const [categories, items] = await Promise.all([getCategories(business.id), getItems(business.id)]);

  try {
    return await runCatalogAssistant({ business, categories, items, history, message: trimmed, image });
  } catch (err) {
    console.error("AI assistant error:", err);
    return { error: "AI asistana ulaşılamadı, lütfen tekrar dene." };
  }
}

export async function applyProposedAction(
  action: AssistantProposedAction,
  imageFile?: File
): Promise<{ error: string | null }> {
  const business = await getCurrentBusiness();
  if (!business) return { error: "İşletme bulunamadı." };

  const supabase = await createClient();
  const hasImage = imageFile && imageFile.size > 0;

  switch (action.kind) {
    case "update_item": {
      const { name, description, price, is_active } = action.changes;
      const update: ServiceOrItemUpdate = {};
      if (name !== undefined) update.name = name;
      if (description !== undefined) update.description = description;
      if (price !== undefined) update.price = price;
      if (is_active !== undefined) update.is_active = is_active;

      if (hasImage) {
        const { url, error: uploadError } = await uploadImage(`${business.id}/items/${action.itemId}`, imageFile);
        if (uploadError) return { error: uploadError };
        update.image_url = url;
      }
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

      // Generated here (rather than left to the DB default) so the item's
      // storage path is known before the row exists, for the image upload below.
      const itemId = crypto.randomUUID();
      let image_url: string | null = null;
      if (hasImage) {
        const { url, error: uploadError } = await uploadImage(`${business.id}/items/${itemId}`, imageFile);
        if (uploadError) return { error: uploadError };
        image_url = url;
      }

      const { error } = await supabase.from("services_or_items").insert({
        id: itemId,
        business_id: business.id,
        category_id: categoryId,
        name: action.name,
        description: action.description,
        price: action.price,
        image_url,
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
