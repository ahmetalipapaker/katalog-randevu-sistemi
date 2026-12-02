import { redirect } from "next/navigation";
import { getCurrentBusiness } from "@/lib/data/business";
import { getCatalogLabel } from "@/lib/business-categories";
import { AssistantChat } from "@/components/ai/AssistantChat";
import { PageHeader } from "@/components/dashboard/PageHeader";

export default async function AssistantPage() {
  const business = await getCurrentBusiness();
  if (!business) redirect("/dashboard/kilavuz");

  const catalogLabel = getCatalogLabel(business);
  const examplePrompt =
    business.business_type === "barber" ? "Sakal tıraşının fiyatını 250 TL yap" : "Latte'nin fiyatını 95 TL yap";

  return (
    <div className="space-y-4">
      <PageHeader
        title="AI Asistan"
        description="Kataloğunu yazarak düzenle. Sen onaylamadan hiçbir şey değişmez."
      />

      <details className="rounded-lg border bg-muted/30 p-4 text-sm">
        <summary className="cursor-pointer font-medium">Nasıl kullanılır?</summary>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted-foreground">
          <li>
            Ne istediğini yaz, örneğin <em>&quot;{examplePrompt}&quot;</em>.
          </li>
          <li>Asistan ne değişeceğini bir kartta gösterir.</li>
          <li>
            Doğruysa <strong>Uygula</strong>&apos;ya bas. Basmazsan hiçbir şey değişmez.
          </li>
          <li>Logo, renk gibi görünüm ayarları buradan değil, Ayarlar sayfasından değişir.</li>
        </ol>
      </details>

      <AssistantChat catalogLabel={catalogLabel} />
    </div>
  );
}
