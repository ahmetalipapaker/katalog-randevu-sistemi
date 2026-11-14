import { redirect } from "next/navigation";
import { getCurrentBusiness } from "@/lib/data/business";
import { getCatalogLabel } from "@/lib/business-categories";
import { AssistantChat } from "@/components/ai/AssistantChat";
import { PageHeader } from "@/components/dashboard/PageHeader";

export default async function AssistantPage() {
  const business = await getCurrentBusiness();
  if (!business) redirect("/dashboard/kilavuz");

  const catalogLabel = getCatalogLabel(business);

  return (
    <div className="space-y-4">
      <PageHeader
        title="AI Asistan"
        description={`${catalogLabel} kataloğunu konuşarak düzenle. Asistan hiçbir şeyi senin onayın olmadan değiştirmez.`}
      />

      <details className="rounded-lg border bg-muted/30 p-4 text-sm">
        <summary className="cursor-pointer font-medium">Nasıl kullanılır?</summary>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted-foreground">
          <li>
            Alt kısımdaki kutuya ne yapmak istediğini düz Türkçe yaz, örn: <em>&quot;Cola&apos;nın fiyatını 120 TL
            yap&quot;</em>.
          </li>
          <li>Asistan bir öneri kartı gösterir: ne değişecek, net olarak yazar.</li>
          <li>
            Kartın üzerindeki <strong>Uygula</strong> butonuna basmadan hiçbir değişiklik gerçekleşmez — önce
            kontrol et, sonra onayla.
          </li>
          <li>
            İçerik önerisi de isteyebilirsin, örn: <em>&quot;Açıklamalar yetersiz, geliştir&quot;</em> — asistan her
            ürün için ayrı öneri kartı çıkarır.
          </li>
          <li>Tema, logo, çalışma saatleri gibi ayarlar bu asistandan değişmez; onlar Ayarlar sayfasından elle yapılır.</li>
        </ol>
      </details>

      <AssistantChat catalogLabel={catalogLabel} />
    </div>
  );
}
