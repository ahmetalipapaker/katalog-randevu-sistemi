import { createClient } from "@/lib/supabase/server";

export type ViewCounts = { category: Record<string, number>; item: Record<string, number> };
export type ReactionCounts = { likes: Record<string, number>; dislikes: Record<string, number> };

export function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

/**
 * Category/item taps grouped in the database. Falls back to reading rows
 * (capped at 1000 by the API) if the counting function isn't installed yet.
 */
export async function getViewCounts(businessId: string, fromIso: string, toIso: string): Promise<ViewCounts> {
  const supabase = await createClient();
  const result: ViewCounts = { category: {}, item: {} };

  const { data, error } = await supabase.rpc("content_view_counts", {
    p_business_id: businessId,
    p_from: fromIso,
    p_to: toIso,
  });

  if (!error && data) {
    for (const row of data) {
      if (!row.target_id) continue;
      const bucket = row.target_type === "category" ? result.category : result.item;
      bucket[row.target_id] = Number(row.n);
    }
    return result;
  }

  const { data: rows } = await supabase
    .from("content_views")
    .select("target_type, target_id")
    .eq("business_id", businessId)
    .gte("viewed_at", fromIso)
    .lt("viewed_at", toIso);
  for (const row of rows ?? []) {
    if (!row.target_id) continue;
    const bucket = row.target_type === "category" ? result.category : result.item;
    bucket[row.target_id] = (bucket[row.target_id] ?? 0) + 1;
  }
  return result;
}

export async function getReactionCounts(businessId: string, fromIso: string): Promise<ReactionCounts> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("item_reactions")
    .select("item_id, reaction")
    .eq("business_id", businessId)
    .gte("created_at", fromIso);
  const result: ReactionCounts = { likes: {}, dislikes: {} };
  for (const r of data ?? []) {
    const bucket = r.reaction === "like" ? result.likes : result.dislikes;
    bucket[r.item_id] = (bucket[r.item_id] ?? 0) + 1;
  }
  return result;
}
