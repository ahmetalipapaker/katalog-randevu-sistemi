import { createClient } from "@/lib/supabase/server";
import type { Staff } from "@/lib/types/database";

export async function getStaff(businessId: string): Promise<Staff[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("staff")
    .select("*")
    .eq("business_id", businessId)
    .order("created_at", { ascending: true });

  return data ?? [];
}
