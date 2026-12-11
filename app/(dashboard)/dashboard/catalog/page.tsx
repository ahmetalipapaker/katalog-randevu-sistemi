import { redirect } from "next/navigation";
import { getCurrentBusiness } from "@/lib/data/business";
import { getCategories, getItems } from "@/lib/data/catalog";
import { AddCategoryForm } from "@/components/catalog/AddCategoryForm";
import { CategorySection } from "@/components/catalog/CategorySection";
import { getCatalogLabel } from "@/lib/business-categories";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { CatalogCoachCard } from "@/components/catalog/CatalogCoachCard";
import { getCatalogCoach } from "@/lib/data/catalog-coach";

export default async function CatalogPage() {
  const business = await getCurrentBusiness();
  if (!business) redirect("/dashboard/kilavuz");

  const [categories, items] = await Promise.all([
    getCategories(business.id),
    getItems(business.id),
  ]);
  const uncategorized = items.filter((i) => !i.category_id);
  const coach = await getCatalogCoach(business, categories, items);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Katalog Yönetimi"
        description={`${getCatalogLabel(business)} sayfandaki kategorileri ve ${business.business_type === "barber" ? "hizmetleri" : "ürünleri"} buradan düzenle.`}
      />
      <CatalogCoachCard result={coach} hasItems={items.length > 0} />
      <div id="katalog-ekle" className="flex scroll-mt-24 justify-end">
        <AddCategoryForm businessId={business.id} />
      </div>

      <div className="space-y-4">
        {categories.map((category, index) => (
          <CategorySection
            key={category.id}
            isFirst={index === 0}
            isLast={index === categories.length - 1}
            category={category}
            items={items.filter((i) => i.category_id === category.id)}
            businessId={business.id}
            businessType={business.business_type}
          />
        ))}
        {uncategorized.length > 0 && (
          <CategorySection
            category={null}
            items={uncategorized}
            businessId={business.id}
            businessType={business.business_type}
          />
        )}
        {categories.length === 0 && uncategorized.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Henüz kategori yok. Başlamak için yukarıdan bir kategori ekle.
          </p>
        )}
      </div>
    </div>
  );
}
