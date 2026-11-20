import { ItemCard } from "./ItemCard";
import type { BusinessType, Category, ServiceOrItem } from "@/lib/types/database";

interface CategoryGroupProps {
  category: Category | null;
  items: ServiceOrItem[];
  businessType: BusinessType;
  businessId: string;
}

export function CategoryGroup({ category, items, businessType, businessId }: CategoryGroupProps) {
  if (items.length === 0) return null;

  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {category ? category.name : "Diğer"}
      </h2>
      <div className="space-y-3">
        {items.map((item) => (
          <ItemCard key={item.id} item={item} businessType={businessType} businessId={businessId} />
        ))}
      </div>
    </section>
  );
}
