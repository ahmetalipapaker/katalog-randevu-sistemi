"use server";

import { createClient } from "@/lib/supabase/server";
import type { ContentViewTargetType, PageEventKind, ReactionType } from "@/lib/types/database";
import { sanitizeSource } from "@/lib/page-sources";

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

const PAGE_EVENT_KINDS: PageEventKind[] = ["visit", "whatsapp", "directions", "instagram", "share", "booking_open"];

// Anonymous counts only: no IP, device id or cookie is stored.
export async function logPageEvent(businessId: string, kind: PageEventKind, source: string | null): Promise<void> {
  if (!PAGE_EVENT_KINDS.includes(kind)) return;
  const supabase = await createClient();
  await supabase.from("page_events").insert({ business_id: businessId, kind, source: sanitizeSource(source) });
}

const MAX_COMMENT_LENGTH = 500;

// Likes are public (counted on the customer page) and carry no text. A
// dislike only counts with a message, since it exists to tell the owner why.
export async function submitItemReaction(
  businessId: string,
  itemId: string,
  reaction: ReactionType,
  comment: string | null
): Promise<void> {
  const trimmed = comment?.trim().slice(0, MAX_COMMENT_LENGTH) || null;
  if (reaction === "dislike" && !trimmed) return;

  const supabase = await createClient();
  await supabase.from("item_reactions").insert({
    business_id: businessId,
    item_id: itemId,
    reaction,
    comment: reaction === "like" ? null : trimmed,
  });
}
