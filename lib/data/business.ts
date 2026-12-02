import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Business } from "@/lib/types/database";

// Both the dashboard layout and every dashboard page call this on each
// navigation — cache() dedupes those into a single auth + DB round trip
// per request instead of one per call site.
export const getCurrentBusiness = cache(async (): Promise<Business | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("businesses")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle();

  return data;
});
