import { coachCatalog, type CoachResult } from "@/lib/catalog-coach";
import { daysAgoIso, getReactionCounts, getViewCounts } from "@/lib/data/engagement-counts";
import type { Business, Category, ServiceOrItem } from "@/lib/types/database";

export async function getCatalogCoach(
  business: Business,
  categories: Category[],
  items: ServiceOrItem[]
): Promise<CoachResult> {
  const [views, reactions] = await Promise.all([
    getViewCounts(business.id, daysAgoIso(30), new Date().toISOString()),
    getReactionCounts(business.id, daysAgoIso(90)),
  ]);

  return coachCatalog({
    businessType: business.business_type,
    categories,
    items,
    categoryViews: views.category,
    itemViews: views.item,
    likes: reactions.likes,
    dislikes: reactions.dislikes,
  });
}
