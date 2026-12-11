import { redirect } from "next/navigation";
import Link from "next/link";
import { Megaphone } from "lucide-react";
import { getCurrentBusiness } from "@/lib/data/business";
import { getAnalyticsReport } from "@/lib/data/analytics-report";
import { getNewCommentCount } from "@/lib/data/comments";
import { createClient } from "@/lib/supabase/server";
import { MarkCommentsSeen } from "@/components/dashboard/MarkCommentsSeen";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { CheckupCard } from "@/components/analytics/CheckupCard";
import { SourceLinks } from "@/components/analytics/SourceLinks";
import { DailyBars, Funnel, Heatmap, KpiCard, RankedBars } from "@/components/analytics/Charts";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { daysInRange, parsePeriodKey, percentChange, PERIOD_LABELS, type PeriodKey } from "@/lib/analytics/metrics";
import { parseCheckupSummary } from "@/lib/analytics/checkup-summary";
import { sourceLabel } from "@/lib/page-sources";

const ACTION_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp'tan yazdı",
  directions: "Yol tarifi aldı",
  instagram: "Instagram'a geçti",
  share: "Sayfanı paylaştı",
  booking_open: "Randevu formunu açtı",
};

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const business = await getCurrentBusiness();
  if (!business) redirect("/dashboard/kilavuz");

  const { p } = await searchParams;
  const periodKey = parsePeriodKey(p);
  const supabase = await createClient();
  const [report, newCommentsCount, { data: insight }] = await Promise.all([
    getAnalyticsReport(business, periodKey),
    getNewCommentCount(business.id),
    supabase.from("business_insights").select("*").eq("business_id", business.id).maybeSingle(),
  ]);

  const bookingEnabled = business.booking_enabled !== false;
  const noun = business.business_type === "barber" ? "randevu" : "rezervasyon";
  const { bookings: b, prevBookings: pb, events: ev, prevEvents: pev, period } = report;
  const days = daysInRange(period.start, period.end);
  const tracking = ev !== null;
  const visits = ev?.visits ?? 0;
  const actionTotal = (e: typeof ev) =>
    e ? (e.actions.whatsapp ?? 0) + (e.actions.directions ?? 0) + (e.actions.instagram ?? 0) : 0;
  const useVisitHeat = tracking && (visits >= 10 || !bookingEnabled);

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Analiz"
        description="İşletmenin durumu, sorunlar ve fırsatlar. Rakamlar Türkiye saatine göre hesaplanır."
      />

      <nav className="flex flex-wrap gap-2" aria-label="Dönem">
        {(Object.keys(PERIOD_LABELS) as PeriodKey[]).map((key) => (
          <Link
            key={key}
            href={key === "month" ? "/dashboard/analiz" : `/dashboard/analiz?p=${key}`}
            aria-current={key === periodKey ? "page" : undefined}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm transition-colors",
              key === periodKey ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent"
            )}
          >
            {PERIOD_LABELS[key]}
          </Link>
        ))}
      </nav>

      <CheckupCard findings={report.findings} cached={parseCheckupSummary(insight?.checkup)} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {bookingEnabled ? (
          <>
            <KpiCard
              label={`Gerçekleşen ${noun}`}
              value={String(b.booked)}
              change={percentChange(b.booked, pb.booked)}
              hint={report.upcoming > 0 ? `${report.upcoming} yaklaşan` : undefined}
            />
            <KpiCard
              label="İptal oranı"
              value={b.cancelRate === null ? "–" : `%${b.cancelRate}`}
              change={b.cancelRate !== null && pb.cancelRate !== null ? b.cancelRate - pb.cancelRate : null}
              invert
            />
            <KpiCard
              label="Tekrar gelen müşteri"
              value={String(b.repeatCustomers)}
              change={percentChange(b.repeatCustomers, pb.repeatCustomers)}
              hint={`${b.customers} müşteriden`}
            />
            <KpiCard label="Sayfa ziyareti" value={tracking ? String(visits) : "–"} change={pev ? percentChange(visits, pev.visits) : null} />
          </>
        ) : (
          <>
            <KpiCard label="Sayfa ziyareti" value={tracking ? String(visits) : "–"} change={pev ? percentChange(visits, pev.visits) : null} />
            <KpiCard
              label="Müşteri aksiyonu"
              value={String(actionTotal(ev))}
              change={pev ? percentChange(actionTotal(ev), actionTotal(pev)) : null}
              hint="WhatsApp, yol tarifi, Instagram"
            />
            <KpiCard
              label="Yol tarifi alan"
              value={String(ev?.actions.directions ?? 0)}
              change={pev ? percentChange(ev?.actions.directions ?? 0, pev.actions.directions ?? 0) : null}
            />
            <KpiCard label="Beğeni" value={String(report.likesTotal)} change={percentChange(report.likesTotal, report.prevLikesTotal)} />
          </>
        )}
      </div>
      <p className="-mt-3 text-xs text-muted-foreground">
        {PERIOD_LABELS[periodKey]} · değişimler {period.compareLabel}.
      </p>

      <div className="grid gap-3 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Günlük {bookingEnabled ? `${noun}lar` : "ziyaretler"}
            </CardTitle>
            <CardDescription>{PERIOD_LABELS[periodKey]}</CardDescription>
          </CardHeader>
          <CardContent>
            <DailyBars days={days} values={bookingEnabled ? b.daily : ev?.daily ?? {}} unit={bookingEnabled ? noun : "ziyaret"} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Bakandan gelene</CardTitle>
            <CardDescription>Sayfana bakanların kaçı harekete geçti</CardDescription>
          </CardHeader>
          <CardContent>
            {tracking && visits > 0 ? (
              <Funnel
                steps={
                  bookingEnabled
                    ? [
                        { label: "Sayfayı açtı", value: visits },
                        { label: `${noun.charAt(0).toUpperCase() + noun.slice(1)} formunu açtı`, value: ev!.actions.booking_open ?? 0 },
                        { label: `${noun.charAt(0).toUpperCase() + noun.slice(1)} aldı`, value: b.booked },
                      ]
                    : [
                        { label: "Sayfayı açtı", value: visits },
                        { label: "Bir aksiyon aldı", value: actionTotal(ev) },
                        { label: "Yol tarifi aldı", value: ev!.actions.directions ?? 0 },
                      ]
                }
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Ziyaretler sayılmaya başladığında burada kaç kişinin bakıp kaçının geldiğini göreceksin. Aşağıdaki
                linkleri paylaş.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Haftanın yoğun gün ve saatleri</CardTitle>
          <CardDescription>
            {useVisitHeat ? "Sayfanın açıldığı saatler" : `${noun.charAt(0).toUpperCase() + noun.slice(1)} saatleri`} ·{" "}
            {PERIOD_LABELS[periodKey]}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Heatmap grid={useVisitHeat ? ev!.heat : b.heat} unit={useVisitHeat ? "ziyaret" : noun} />
        </CardContent>
      </Card>

      <div id="kaynaklar" className="grid scroll-mt-6 gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Ziyaretçiler nereden geliyor?</CardTitle>
            <CardDescription>{PERIOD_LABELS[periodKey]}</CardDescription>
          </CardHeader>
          <CardContent>
            <RankedBars
              entries={(ev?.sources ?? []).map((s) => ({ name: sourceLabel(s.key), count: s.count }))}
              unit="ziyaret"
              empty="Henüz ziyaret verisi yok. Yandaki etiketli linkleri paylaştıkça burada görünür."
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Paylaşım linklerin</CardTitle>
            <CardDescription>Her kanalda kendi linkini kullan, hangisinin işe yaradığını gör.</CardDescription>
          </CardHeader>
          <CardContent>
            <SourceLinks slug={business.slug} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Müşterilerin sayfada ne yaptı?</CardTitle>
          </CardHeader>
          <CardContent>
            <RankedBars
              entries={Object.entries(ev?.actions ?? {})
                .filter(([k]) => bookingEnabled || k !== "booking_open")
                .map(([k, n]) => ({ name: ACTION_LABELS[k] ?? k, count: n }))
                .sort((x, y) => y.count - x.count)}
              unit="kez"
              empty="Henüz bir aksiyon yok."
            />
          </CardContent>
        </Card>

        {bookingEnabled && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">En yoğun {noun} saatleri</CardTitle>
            </CardHeader>
            <CardContent>
              <RankedBars entries={b.topHours.map((t) => ({ name: t.hour, count: t.count }))} unit={noun} />
            </CardContent>
          </Card>
        )}

        {business.business_type === "barber" && (
          <>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">En çok tercih edilen kategoriler</CardTitle>
              </CardHeader>
              <CardContent>
                <RankedBars entries={report.topCategories} unit="randevu" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">En az tercih edilen hizmetler</CardTitle>
                <CardDescription>Kampanya ya da öne çıkarma için aday</CardDescription>
              </CardHeader>
              <CardContent>
                <RankedBars entries={report.leastBooked} unit="randevu" />
              </CardContent>
            </Card>
          </>
        )}

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">En çok bakılan kategoriler</CardTitle>
          </CardHeader>
          <CardContent>
            <RankedBars entries={report.viewedCategories} unit="tıklama" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">En çok bakılan ürünler</CardTitle>
            <CardDescription>Fotoğrafına dokunulma sayısı</CardDescription>
          </CardHeader>
          <CardContent>
            <RankedBars entries={report.viewedItems} unit="tıklama" />
          </CardContent>
        </Card>
      </div>

      <div id="yorumlar" className="scroll-mt-6">
        {newCommentsCount > 0 && <MarkCommentsSeen />}
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">Beğeniler ve Yorumlar</h2>
        <div className="grid gap-3 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Müşteri yorumları</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              {report.comments.length === 0 && <p>Bu dönemde yorum yok.</p>}
              {report.comments.slice(0, 10).map((c, i) => (
                <p key={i}>
                  {c.reaction === "like" ? "👍" : "👎"} <span className="font-medium text-foreground">{c.itemName}</span>:{" "}
                  {c.comment}
                </p>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Ürünlere göre beğeni</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-muted-foreground">
              {report.itemReactions.length === 0 && <p>Bu dönemde beğeni yok.</p>}
              {report.itemReactions.map((i) => (
                <p key={i.name} className="flex justify-between gap-2">
                  <span className="truncate text-foreground">{i.name}</span>
                  <span className="shrink-0 tabular-nums">
                    👍 {i.likes} · 👎 {i.dislikes}
                  </span>
                </p>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-sm">
          <Megaphone className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          Bu verilere göre Instagram ve WhatsApp paylaşımı hazırlamak ister misin?
        </p>
        <Link href="/dashboard/paylasim" className={cn(buttonVariants({ size: "sm" }), "shrink-0")}>
          Paylaşım Stüdyosu
        </Link>
      </div>
    </div>
  );
}
