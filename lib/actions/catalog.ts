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

// Kampanya fiyatı boş bırakılabilir; doluysa normal fiyattan düşük olmalı.
function parseSalePrice(raw: FormDataEntryValue | null, price: number): { value: number | null; error?: string } {
  const text = typeof raw === "string" ? raw.trim().replace(",", ".") : "";
  if (!text) return { value: null };
  const value = Number(text);
  if (Number.isNaN(value) || value < 0) return { value: null, error: "Geçerli bir kampanya fiyatı girin." };
  if (value >= price) return { value: null, error: "Kampanya fiyatı normal fiyattan düşük olmalı." };
  return { value };
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function nextItemSortOrder(supabase: Supabase, businessId: string, categoryId: string | null): Promise<number> {
  let query = supabase
    .from("services_or_items")
    .select("sort_order")
    .eq("business_id", businessId)
    .order("sort_order", { ascending: false })
    .limit(1);
  query = categoryId ? query.eq("category_id", categoryId) : query.is("category_id", null);
  const { data } = await query;
  return (data?.[0]?.sort_order ?? -1) + 1;
}

// Swaps a row with its neighbour and rewrites the whole list as 0..n-1, so
// rows that all started at sort_order 0 get a stable order on first move.
function reorder<T extends { id: string }>(rows: T[], id: string, direction: -1 | 1): T[] | null {
  const index = rows.findIndex((r) => r.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= rows.length) return null;
  const next = [...rows];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

async function nextCategorySortOrder(supabase: Supabase, businessId: string): Promise<number> {
  const { data } = await supabase
    .from("categories")
    .select("sort_order")
    .eq("business_id", businessId)
    .order("sort_order", { ascending: false })
    .limit(1);
  return (data?.[0]?.sort_order ?? -1) + 1;
}

function revalidateCatalog() {
  revalidatePath("/dashboard/catalog");
  revalidatePath("/[slug]", "page");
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
    .insert({ id: categoryId, business_id: businessId, name, image_url, sort_order: await nextCategorySortOrder(supabase, businessId) });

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
  const is_featured = formData.get("is_featured") === "on";

  if (Number.isNaN(price) || price < 0) {
    return { error: "Geçerli bir fiyat girin." };
  }
  const sale = parseSalePrice(formData.get("sale_price"), price);
  if (sale.error) return { error: sale.error };
  const sale_price = sale.value;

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
    is_featured,
    sale_price,
    sort_order: await nextItemSortOrder(supabase, businessId, categoryId),
  });

  if (error) return { error: error.message };

  revalidateCatalog();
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
  const is_featured = formData.get("is_featured") === "on";

  if (Number.isNaN(price) || price < 0) {
    return { error: "Geçerli bir fiyat girin." };
  }
  const sale = parseSalePrice(formData.get("sale_price"), price);
  if (sale.error) return { error: sale.error };
  const sale_price = sale.value;

  const supabase = await createClient();
  const ownershipError = await assertOwnsBusiness(supabase, businessId);
  if (ownershipError) return { error: ownershipError };

  const update: ServiceOrItemUpdate = { name, description, price, duration_minutes, is_active, is_featured, sale_price };

  const imageFile = formData.get("image_file");
  if (imageFile instanceof File && imageFile.size > 0) {
    const { url, error: uploadError } = await uploadImage(`${businessId}/items/${itemId}`, imageFile);
    if (uploadError) return { error: uploadError };
    update.image_url = url;
  }

  const { error } = await supabase.from("services_or_items").update(update).eq("id", itemId);

  if (error) return { error: error.message };

  revalidateCatalog();
  return { error: null };
}

export async function deleteItem(itemId: string) {
  const supabase = await createClient();
  await supabase.from("services_or_items").delete().eq("id", itemId);
  revalidatePath("/dashboard/catalog");
}

// ---------------------------------------------------------------------
// Öne çıkarma ve sıralama
// ---------------------------------------------------------------------

export async function setItemFeatured(itemId: string, featured: boolean): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { data: item } = await supabase.from("services_or_items").select("business_id").eq("id", itemId).maybeSingle();
  if (!item) return { error: "Ürün bulunamadı." };
  const ownershipError = await assertOwnsBusiness(supabase, item.business_id);
  if (ownershipError) return { error: ownershipError };

  const { error } = await supabase.from("services_or_items").update({ is_featured: featured }).eq("id", itemId);
  if (error) return { error: error.message };
  revalidateCatalog();
  return { error: null };
}

export async function moveItem(itemId: string, direction: -1 | 1): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { data: item } = await supabase
    .from("services_or_items")
    .select("business_id, category_id")
    .eq("id", itemId)
    .maybeSingle();
  if (!item) return { error: "Ürün bulunamadı." };
  const ownershipError = await assertOwnsBusiness(supabase, item.business_id);
  if (ownershipError) return { error: ownershipError };

  let query = supabase
    .from("services_or_items")
    .select("id")
    .eq("business_id", item.business_id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  query = item.category_id ? query.eq("category_id", item.category_id) : query.is("category_id", null);
  const { data: siblings } = await query;

  const next = reorder(siblings ?? [], itemId, direction);
  if (!next) return { error: null };
  const results = await Promise.all(
    next.map((row, i) => supabase.from("services_or_items").update({ sort_order: i }).eq("id", row.id))
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return { error: failed.error.message };
  revalidateCatalog();
  return { error: null };
}

export async function moveCategory(categoryId: string, direction: -1 | 1): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { data: category } = await supabase.from("categories").select("business_id").eq("id", categoryId).maybeSingle();
  if (!category) return { error: "Kategori bulunamadı." };
  const ownershipError = await assertOwnsBusiness(supabase, category.business_id);
  if (ownershipError) return { error: ownershipError };

  const { data: siblings } = await supabase
    .from("categories")
    .select("id")
    .eq("business_id", category.business_id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  const next = reorder(siblings ?? [], categoryId, direction);
  if (!next) return { error: null };
  const results = await Promise.all(
    next.map((row, i) => supabase.from("categories").update({ sort_order: i }).eq("id", row.id))
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return { error: failed.error.message };
  revalidateCatalog();
  return { error: null };
}
