import { redirect } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { getCurrentBusiness } from "@/lib/data/business";
import { getAppointmentsForDate } from "@/lib/data/appointments";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { QrCodeCard } from "@/components/dashboard/QrCodeCard";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { DangerZone } from "@/components/settings/DangerZone";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function DashboardPage() {
  const business = await getCurrentBusiness();
  if (!business) redirect("/dashboard/kilavuz");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const todayDate = format(new Date(), "yyyy-MM-dd");
  const todayAppointments = await getAppointmentsForDate(business.id, todayDate);
  const activeToday = todayAppointments.filter((a) => a.status !== "cancelled");
  const pendingToday = activeToday.filter((a) => a.status === "pending").length;
  const firstTime = activeToday[0]?.appointment_time?.slice(0, 5);
  const lastTime = activeToday[activeToday.length - 1]?.appointment_time?.slice(0, 5);
  const noun = business.business_type === "barber" ? "randevu" : "rezervasyon";

  return (
    <div className="space-y-4">
      <PageHeader title={`Merhaba, ${business.name}`} />

      <Card className="border-primary">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Bugün</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          {activeToday.length === 0 ? (
            <p className="text-muted-foreground">Bugün için {noun} yok.</p>
          ) : (
            <>
              <p>
                <span className="font-medium">{activeToday.length}</span> {noun}
                {pendingToday > 0 && (
                  <span className="text-muted-foreground"> · {pendingToday} tanesi onay bekliyor</span>
                )}
              </p>
              {firstTime && lastTime && (
                <p className="text-muted-foreground">
                  İlk: {firstTime} · Son: {lastTime}
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <div className="flex gap-2">
        <Link href="/dashboard/catalog" className={cn(buttonVariants())}>
          Kataloğu Düzenle
        </Link>
        <Link href="/dashboard/appointments" className={cn(buttonVariants({ variant: "outline" }))}>
          Randevuları Gör
        </Link>
      </div>
      <QrCodeCard slug={business.slug} />

      {user?.email && (
        <DangerZone businessId={business.id} businessSlug={business.slug} userEmail={user.email} />
      )}
    </div>
  );
}
