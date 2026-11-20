"use server";

import { createClient } from "@/lib/supabase/server";
import type { ContentViewTargetType, ReactionType } from "@/lib/types/database";

// Fire-and-forget from the public page — a failed tracking insert should
// never surface an error to the customer or block their browsing.

export async function logContentView(
  businessId: string,
  targetType: ContentViewTargetType,
  targetId: string | null
): Promise<void> {
  const supabase = await createClient();
  await supabase.from("content_views").insert({ business_id: businessId, target_type: targetType, target_id: targetId });
}

export async function submitItemReaction(
  businessId: string,
  itemId: string,
  reaction: ReactionType,
  comment: string | null
): Promise<void> {
  const supabase = await createClient();
  await supabase.from("item_reactions").insert({ business_id: businessId, item_id: itemId, reaction, comment });
}
