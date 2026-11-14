import { createClient } from "@/lib/supabase/server";
import type { Category, ServiceOrItem } from "@/lib/types/database";

export async function getCategories(businessId: string): Promise<Category[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("categories")
    .select("*")
    .eq("business_id", businessId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  return data ?? [];
}

export async function getItems(businessId: string): Promise<ServiceOrItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("services_or_items")
    .select("*")
    .eq("business_id", businessId)
    .order("created_at", { ascending: true });

  return data ?? [];
}
