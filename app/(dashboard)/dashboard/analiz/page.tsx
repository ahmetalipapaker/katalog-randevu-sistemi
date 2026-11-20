import { redirect } from "next/navigation";
import { getCurrentBusiness } from "@/lib/data/business";
import { getBusinessAnalytics } from "@/lib/data/analytics";
import { generateAnalyticsRecommendation } from "@/lib/ai/analytics-advisor";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default async function AnalyticsPage() {
  const business = await getCurrentBusiness();
  if (!business) redirect("/dashboard/kilavuz");

  const stats = await getBusinessAnalytics(business);

  const supabase = await createClient();
  const { data: cached } = await supabase
    .from("business_insights")
    .select("recommendation, generated_at")
    .eq("business_id", business.id)
    .maybeSingle();

  const today = new Date().toISOString().slice(0, 10);
  let recommendation = cached?.recommendation ?? null;

  if (!cached || cached.generated_at.slice(0, 10) !== today) {
    recommendation = await generateAnalyticsRecommendation(business, stats);
    await supabase.from("business_insights").upsert({
      business_id: business.id,
      recommendation,
      generated_at: new Date().toISOString(),
    });
  }

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Analiz" description="Bu ayki performansın ve günlük AI tavsiyen burada." />

      {recommendation && (
        <Card className="border-primary">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">AI Tavsiyesi</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">{recommendation}</CardContent>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Bu Ay</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-muted-foreground">
            <p>Toplam randevu/rezervasyon: {stats.totalThisMonth}</p>
            <p>Onaylanan: {stats.confirmedCount}</p>
            <p>İptal edilen: {stats.cancelledCount}</p>
          </CardContent>
        </Card>

        {stats.hasServiceData ? (
          <>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">En Çok Tercih Edilen Kategoriler</CardTitle>
                <CardDescription>İlk 3</CardDescription>
              </CardHeader>
              <CardContent className="space-y-1 text-sm text-muted-foreground">
                {stats.topCategories.length === 0 && <p>Henüz yeterli veri yok.</p>}
                {stats.topCategories.map((c) => (
                  <p key={c.name}>
                    • {c.name} ({c.count})
                  </p>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">En Az Tercih Edilen Hizmetler</CardTitle>
                <CardDescription>İlk 3</CardDescription>
              </CardHeader>
              <CardContent className="space-y-1 text-sm text-muted-foreground">
                {stats.leastBookedItems.length === 0 && <p>Henüz yeterli veri yok.</p>}
                {stats.leastBookedItems.map((i) => (
                  <p key={i.name}>
                    • {i.name} ({i.count})
                  </p>
                ))}
              </CardContent>
            </Card>
          </>
        ) : (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Ürün/Hizmet Bazlı Analiz</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Masa ayırtmada müşteriden hangi ürünü istediği sorulmuyor, sadece tarih/saat alınıyor — bu yüzden
              "en çok/en az tercih edilen" bu işletme tipinde hesaplanamıyor. Bu analiz şu an sadece randevu bazlı
              (hizmet + personel) işletmelerde kullanılabilir.
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Tekrar Gelen Müşteriler</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {stats.repeatCustomerCount} müşteri bu ay birden fazla kez geldi.
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">En Yoğun Saatler</CardTitle>
            <CardDescription>İlk 3</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-muted-foreground">
            {stats.topTimeSlots.length === 0 && <p>Henüz yeterli veri yok.</p>}
            {stats.topTimeSlots.map((t) => (
              <p key={t.hour}>
                • {t.hour} ({t.count})
              </p>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
