import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getCurrentBusiness } from "@/lib/data/business";
import { isTrialExpired } from "@/lib/trial";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { RedeemCodeForm } from "@/components/settings/RedeemCodeForm";
import { cn } from "@/lib/utils";

const PLANS = [
  {
    id: "deneme" as const,
    title: "Deneme",
    price: "7 gün ücretsiz",
    features: ["Katalog ve randevu yönetimi", "AI Asistan: günde 5 mesaj"],
  },
  {
    id: "temel" as const,
    title: "Temel",
    price: "500 TL/ay",
    features: ["Katalog ve randevu yönetimi", "AI Asistan: günde 30 mesaj"],
  },
  {
    id: "pro" as const,
    title: "Pro",
    price: "1000 TL/ay",
    features: ["AI Asistan: günde 100 mesaj", "Müşteri sayfasında AI önerisi"],
  },
];

export default async function PlanlarimPage() {
  const business = await getCurrentBusiness();
  const expired = business ? isTrialExpired(business) : false;

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Planlarım"
        description="Mevcut planını gör, dilersen bir kod kullanarak plan değiştir."
      />

      {expired && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          7 günlük deneme süren doldu. Panele devam edebilmek için bir plan yükseltmen (ya da bir kod kullanman)
          gerekiyor.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {PLANS.map((p) => {
          const isCurrent = business?.plan === p.id;
          return (
            <Card key={p.id} className={cn(isCurrent && "border-primary")}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  {p.title}
                  {isCurrent && (
                    <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">
                      Mevcut Planın
                    </span>
                  )}
                </CardTitle>
                <CardDescription>{p.price}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-1 pt-0 text-sm text-muted-foreground">
                {p.features.map((f) => (
                  <p key={f}>• {f}</p>
                ))}
              </CardContent>
              {!isCurrent && (
                <CardContent className="pt-0">
                  <details className="group">
                    <summary
                      className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-full cursor-pointer")}
                    >
                      Seç
                    </summary>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Ödeme sistemi yakında — şimdilik bu planı seçmek için bizimle doğrudan iletişime geç.
                    </p>
                  </details>
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        Plan yükseltmek için şimdilik bizimle doğrudan iletişime geç, ödeme sistemi yakında bu sayfaya eklenecek.
      </p>

      {business && <RedeemCodeForm businessId={business.id} />}

      {business && !expired && (
        <div className="rounded-lg border bg-muted/30 p-4">
          <Link href="/dashboard/kilavuz" className={cn(buttonVariants(), "gap-1.5")}>
            Devam Et
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </div>
  );
}
