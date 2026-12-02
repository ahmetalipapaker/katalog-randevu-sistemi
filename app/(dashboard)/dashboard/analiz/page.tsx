import { redirect } from "next/navigation";
import Link from "next/link";
import { Lock } from "lucide-react";
import { getCurrentBusiness } from "@/lib/data/business";
import { getBusinessAnalytics, getEngagementStats } from "@/lib/data/analytics";
import { getNewCommentCount } from "@/lib/data/comments";
import { MarkCommentsSeen } from "@/components/dashboard/MarkCommentsSeen";
import { generateAnalyticsRecommendation } from "@/lib/ai/analytics-advisor";
import { generateSocialContent } from "@/lib/ai/social-content-advisor";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { CopyButton } from "@/components/dashboard/CopyButton";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default async function AnalyticsPage() {
  const business = await getCurrentBusiness();
  if (!business) redirect("/dashboard/kilavuz");

  const [stats, engagement, newCommentsCount] = await Promise.all([
    getBusinessAnalytics(business),
    getEngagementStats(business),
    getNewCommentCount(business.id),
  ]);
  const isPro = business.plan === "pro";

  const supabase = await createClient();
  const { data: cached } = await supabase
    .from("business_insights")
    .select("recommendation, social_content, generated_at")
    .eq("business_id", business.id)
    .maybeSingle();

  const today = new Date().toISOString().slice(0, 10);
  let recommendation = cached?.recommendation ?? null;
  let socialContent = cached?.social_content ?? null;

  if (!cached || cached.generated_at.slice(0, 10) !== today) {
    recommendation = await generateAnalyticsRecommendation(business, stats, engagement);
    socialContent = isPro ? await generateSocialContent(business, stats, engagement) : null;
    await supabase.from("business_insights").upsert({
      business_id: business.id,
      recommendation,
      social_content: socialContent,
      generated_at: new Date().toISOString(),
    });
  }

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Analiz" description="Bu ayki sonuçların ve yapay zekânın sana önerileri." />

      {recommendation && (
        <Card className="border-primary">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">AI Tavsiyesi</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">{recommendation}</CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Paylaşıma Hazır İçerik</CardTitle>
          <CardDescription>Kopyalayıp Instagram veya WhatsApp&apos;ta paylaş.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {isPro ? (
            <>
              <p>{socialContent}</p>
              {socialContent && <CopyButton text={socialContent} />}
            </>
          ) : (
            <div className="flex items-center justify-between gap-4 rounded-md border bg-muted/30 p-3">
              <p className="flex items-center gap-2 text-muted-foreground">
                <Lock className="h-4 w-4 shrink-0" />
                Bu özellik Pro plana özel.
              </p>
              <Link href="/dashboard/planlarim" className={cn(buttonVariants({ size: "sm" }))}>
                Pro&apos;ya Geç
              </Link>
            </div>
          )}
        </CardContent>
      </Card>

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
              Masa rezervasyonunda müşteri ürün seçmediği için hangi ürünün daha çok tercih edildiği hesaplanamıyor.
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

      <div id="yorumlar" className="scroll-mt-6">
        {newCommentsCount > 0 && <MarkCommentsSeen />}
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">Beğeniler ve Yorumlar</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Müşteri Yorumları</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              {engagement.recentComments.length === 0 && <p>Henüz yorum yok.</p>}
              {engagement.recentComments.map((c, i) => (
                <p key={i}>
                  {c.reaction === "like" ? "👍" : "👎"} <span className="font-medium">{c.itemName}</span>:{" "}
                  {c.comment}
                </p>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Ürünlere Göre Beğeni</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-muted-foreground">
              {engagement.itemReactions.length === 0 && <p>Henüz beğeni/beğenmeme yok.</p>}
              {engagement.itemReactions.map((i) => (
                <p key={i.name}>
                  • {i.name}: 👍 {i.likes} · 👎 {i.dislikes}
                </p>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">
          Görüntülenme Raporu
          <span className="ml-1 font-normal">
            — müşterilerin sayfanda en çok neye baktığı
          </span>
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">En Çok Bakılan Kategoriler</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-muted-foreground">
              {engagement.mostViewedCategories.every((c) => c.count === 0) && <p>Henüz yeterli veri yok.</p>}
              {engagement.mostViewedCategories.map((c) => (
                <p key={c.name}>
                  • {c.name} ({c.count})
                </p>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">En Çok Bakılan Ürünler</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-muted-foreground">
              {engagement.mostViewedItems.every((i) => i.count === 0) && <p>Henüz yeterli veri yok.</p>}
              {engagement.mostViewedItems.map((i) => (
                <p key={i.name}>
                  • {i.name} ({i.count})
                </p>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
