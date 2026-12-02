import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

// "Last opened Analiz" lives in a cookie rather than the database, so it's
// tracked per device. First visit counts the last week's comments.
export const COMMENTS_SEEN_COOKIE = "comments_seen_at";
const FIRST_VISIT_LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000;

export const getNewCommentCount = cache(async (businessId: string): Promise<number> => {
  const seen = (await cookies()).get(COMMENTS_SEEN_COOKIE)?.value;
  const since =
    seen && !Number.isNaN(Date.parse(seen)) ? seen : new Date(Date.now() - FIRST_VISIT_LOOKBACK_MS).toISOString();

  const supabase = await createClient();
  const { count } = await supabase
    .from("item_reactions")
    .select("id", { count: "exact", head: true })
    .eq("business_id", businessId)
    .not("comment", "is", null)
    .gt("created_at", since);

  return count ?? 0;
});
