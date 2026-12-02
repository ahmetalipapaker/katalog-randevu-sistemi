import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Business } from "@/lib/types/database";
import type { User } from "@supabase/supabase-js";

// Several places on a single dashboard navigation need the signed-in
// user (the layout, getCurrentBusiness, server actions) — cache() makes
// them share one auth round trip per request instead of one each.
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

// Both the dashboard layout and every dashboard page call this on each
// navigation — cache() dedupes those into a single DB round trip per
// request instead of one per call site.
export const getCurrentBusiness = cache(async (): Promise<Business | null> => {
  const user = await getCurrentUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data } = await supabase
    .from("businesses")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle();

  return data;
});
