"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { uploadImage } from "@/lib/storage";
import type { CategoryUpdate, ServiceOrItemUpdate } from "@/lib/types/database";

export interface CatalogActionState {
  error: string | null;
}

async function assertOwnsBusiness(
  supabase: Awaited<ReturnType<typeof createClient>>,
  businessId: string
): Promise<string | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return "Bu işlem için giriş yapmalısınız.";

  const { data: business } = await supabase
    .from("businesses")
    .select("owner_id")
    .eq("id", businessId)
    .maybeSingle();

  if (!business || business.owner_id !== user.id) {
    return "Bu işletmeyi düzenleme yetkiniz yok.";
  }
  return null;
}

// ---------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------

export async function createCategory(
  businessId: string,
  _prevState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const name = (formData.get("name") as string)?.trim();
  if (!name) return { error: "Kategori adı gerekli." };

  const supabase = await createClient();
  const ownershipError = await assertOwnsBusiness(supabase, businessId);
  if (ownershipError) return { error: ownershipError };

  // Generated here (rather than left to the DB default) so the category's
  // storage path is known before the row exists, for the image upload below.
  const categoryId = crypto.randomUUID();

  let image_url: string | null = null;
  const imageFile = formData.get("image_file");
  if (imageFile instanceof File && imageFile.size > 0) {
    const { url, error: uploadError } = await uploadImage(`${businessId}/categories/${categoryId}`, imageFile);
    if (uploadError) return { error: uploadError };
    image_url = url;
  }

  const { error } = await supabase
    .from("categories")
    .insert({ id: categoryId, business_id: businessId, name, image_url, sort_order: 0 });

  if (error) return { error: error.message };

  revalidatePath("/dashboard/catalog");
  revalidatePath("/[slug]", "page");
  return { error: null };
}

export async function updateCategory(
  businessId: string,
  categoryId: string,
  _prevState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const name = (formData.get("name") as string)?.trim();
  if (!name) return { error: "Kategori adı gerekli." };

  const supabase = await createClient();
  const ownershipError = await assertOwnsBusiness(supabase, businessId);
  if (ownershipError) return { error: ownershipError };

  const update: CategoryUpdate = { name };

  const imageFile = formData.get("image_file");
  if (imageFile instanceof File && imageFile.size > 0) {
    const { url, error: uploadError } = await uploadImage(`${businessId}/categories/${categoryId}`, imageFile);
    if (uploadError) return { error: uploadError };
    update.image_url = url;
  }

  const { error } = await supabase.from("categories").update(update).eq("id", categoryId);

  if (error) return { error: error.message };

  revalidatePath("/dashboard/catalog");
  revalidatePath("/[slug]", "page");
  return { error: null };
}

export async function deleteCategory(categoryId: string) {
  const supabase = await createClient();
  await supabase.from("categories").delete().eq("id", categoryId);
  revalidatePath("/dashboard/catalog");
}

// ---------------------------------------------------------------------
// Services / Items
// ---------------------------------------------------------------------

export async function createItem(
  businessId: string,
  categoryId: string | null,
  _prevState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const name = (formData.get("name") as string)?.trim();
  if (!name) return { error: "Ürün/hizmet adı gerekli." };

  const description = ((formData.get("description") as string) || "").trim() || null;
  const price = Number(formData.get("price"));
  const durationRaw = formData.get("duration_minutes") as string;
  const duration_minutes = durationRaw ? Number(durationRaw) : null;
  const is_active = formData.get("is_active") === "on";

  if (Number.isNaN(price) || price < 0) {
    return { error: "Geçerli bir fiyat girin." };
  }

  const supabase = await createClient();
  const ownershipError = await assertOwnsBusiness(supabase, businessId);
  if (ownershipError) return { error: ownershipError };

  // Generated here (rather than left to the DB default) so the item's
  // storage path is known before the row exists, for the image upload below.
  const itemId = crypto.randomUUID();

  let image_url: string | null = null;
  const imageFile = formData.get("image_file");
  if (imageFile instanceof File && imageFile.size > 0) {
    const { url, error: uploadError } = await uploadImage(`${businessId}/items/${itemId}`, imageFile);
    if (uploadError) return { error: uploadError };
    image_url = url;
  }

  const { error } = await supabase.from("services_or_items").insert({
    id: itemId,
    business_id: businessId,
    category_id: categoryId,
    name,
    description,
    price,
    duration_minutes,
    image_url,
    is_active,
  });

  if (error) return { error: error.message };

  revalidatePath("/dashboard/catalog");
  return { error: null };
}

export async function updateItem(
  businessId: string,
  itemId: string,
  _prevState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const name = (formData.get("name") as string)?.trim();
  if (!name) return { error: "Ürün/hizmet adı gerekli." };

  const description = ((formData.get("description") as string) || "").trim() || null;
  const price = Number(formData.get("price"));
  const durationRaw = formData.get("duration_minutes") as string;
  const duration_minutes = durationRaw ? Number(durationRaw) : null;
  const is_active = formData.get("is_active") === "on";

  if (Number.isNaN(price) || price < 0) {
    return { error: "Geçerli bir fiyat girin." };
  }

  const supabase = await createClient();
  const ownershipError = await assertOwnsBusiness(supabase, businessId);
  if (ownershipError) return { error: ownershipError };

  const update: ServiceOrItemUpdate = { name, description, price, duration_minutes, is_active };

  const imageFile = formData.get("image_file");
  if (imageFile instanceof File && imageFile.size > 0) {
    const { url, error: uploadError } = await uploadImage(`${businessId}/items/${itemId}`, imageFile);
    if (uploadError) return { error: uploadError };
    update.image_url = url;
  }

  const { error } = await supabase.from("services_or_items").update(update).eq("id", itemId);

  if (error) return { error: error.message };

  revalidatePath("/dashboard/catalog");
  return { error: null };
}

export async function deleteItem(itemId: string) {
  const supabase = await createClient();
  await supabase.from("services_or_items").delete().eq("id", itemId);
  revalidatePath("/dashboard/catalog");
}
