import { ItemCard } from "./ItemCard";
import type { BusinessType, Category, ServiceOrItem } from "@/lib/types/database";

interface CategoryGroupProps {
  category: Category | null;
  items: ServiceOrItem[];
  businessType: BusinessType;
  businessId: string;
  likeCounts: Record<string, number>;
  popularIds: string[];
}

export function CategoryGroup({ category, items, businessType, businessId, likeCounts, popularIds }: CategoryGroupProps) {
  if (items.length === 0) return null;

  return (
    <section>
      {category && <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{category.name}</h2>}
      <div className="space-y-3">
        {items.map((item, i) => (
          <div key={item.id} className="fade-up" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
            <ItemCard
              item={item}
              businessType={businessType}
              businessId={businessId}
              likeCount={likeCounts[item.id] ?? 0}
              isPopular={popularIds.includes(item.id)}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
