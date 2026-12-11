import { redirect } from "next/navigation";
import Link from "next/link";
import { getHoursForDate, getWorkingHours, nowInIstanbul } from "@/lib/working-hours";
import { getCurrentBusiness } from "@/lib/data/business";
import { getAppointmentsForDate } from "@/lib/data/appointments";
import { getNewCommentCount } from "@/lib/data/comments";
import { ChevronRight, MessageSquareText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { QrCodeCard } from "@/components/dashboard/QrCodeCard";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { SetupProgressCard } from "@/components/dashboard/SetupProgressCard";
import { PushNotificationsCard } from "@/components/dashboard/PushNotificationsCard";
import { TodayTimeline } from "@/components/dashboard/TodayTimeline";
import { AppointmentRow } from "@/components/appointments/AppointmentRow";
import { DangerZone } from "@/components/settings/DangerZone";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const MIN_ITEMS_FOR_SETUP = 3;

export default async function DashboardPage() {
  const business = await getCurrentBusiness();
  if (!business) redirect("/dashboard/kilavuz");

  const supabase = await createClient();
  // Istanbul's date, not the server's: on a UTC server, 00:00–03:00 in Turkey is still "yesterday".
  const todayDate = nowInIstanbul().date;
  const todayHours = getHoursForDate(getWorkingHours(business.working_hours), todayDate);
  const [
    {
      data: { user },
    },
    todayAppointments,
    { count: itemCount },
    newCommentsCount,
  ] = await Promise.all([
    supabase.auth.getUser(),
    getAppointmentsForDate(business.id, todayDate),
    supabase.from("services_or_items").select("id", { count: "exact", head: true }).eq("business_id", business.id),
    getNewCommentCount(business.id),
  ]);

  const activeToday = todayAppointments.filter((a) => a.status !== "cancelled");
  const pendingToday = activeToday.filter((a) => a.status === "pending").length;
  const isBarber = business.business_type === "barber";
  const noun = isBarber ? "randevu" : "rezervasyon";

  const setupSteps = [
    { label: "Logo yükle", done: !!business.logo_url, href: "/dashboard/settings" },
    { label: "Kapak fotoğrafı ekle", done: !!business.cover_image_url, href: "/dashboard/settings" },
    { label: "Rengini seç", done: !!business.theme_color, href: "/dashboard/settings" },
    { label: "Hakkımızda yaz", done: !!business.about_text, href: "/dashboard/settings" },
    {
      label: `En az ${MIN_ITEMS_FOR_SETUP} ${isBarber ? "hizmet" : "ürün"} ekle`,
      done: (itemCount ?? 0) >= MIN_ITEMS_FOR_SETUP,
      href: "/dashboard/catalog",
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={`Merhaba, ${business.name}`} />

      {newCommentsCount > 0 && (
        <Link
          href="/dashboard/analiz#yorumlar"
          className="fade-up flex items-center gap-3 rounded-xl border border-primary/30 bg-card p-4 transition-all duration-200 hover:-translate-y-px hover:shadow-md motion-reduce:hover:translate-y-0"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <MessageSquareText className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium">
              {newCommentsCount} yeni müşteri yorumu
            </span>
            <span className="block text-sm text-muted-foreground">Müşteriler beğenmedikleri ürünler için mesaj bıraktı.</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Link>
      )}

      <SetupProgressCard steps={setupSteps} />

      <PushNotificationsCard />

      {business.booking_enabled === false ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Online randevu kapalı</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Müşterilerin sayfanı dijital katalog olarak görüyor; WhatsApp, Yol Tarifi ve Instagram dokunuşlarını
              Analiz&apos;de takip edebilirsin. Randevu almak istersen Ayarlar&apos;dan açabilirsin.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href="/dashboard/analiz" className={cn(buttonVariants({ size: "sm" }))}>
                Analiz&apos;e git
              </Link>
              <Link href="/dashboard/settings" className={cn(buttonVariants({ size: "sm", variant: "outline" }))}>
                Ayarlar
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
      <Card>
        <CardHeader className="flex flex-row items-baseline justify-between space-y-0 pb-3">
          <CardTitle className="text-base">Bugün</CardTitle>
          <p className="text-sm text-muted-foreground">
            {activeToday.length === 0
              ? `Bugün için ${noun} yok`
              : `${activeToday.length} ${noun}${pendingToday > 0 ? ` · ${pendingToday} onay bekliyor` : ""}`}
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <TodayTimeline
            hours={todayHours}
            appointments={activeToday.map((a) => ({
              id: a.id,
              start: a.appointment_time,
              end: a.end_time,
              status: a.status,
              customerName: a.customer_name,
            }))}
          />
          {activeToday.length > 0 && (
            <div className="-mx-6 divide-y border-t">
              {activeToday.map((appointment) => (
                <AppointmentRow
                key={appointment.id}
                appointment={appointment}
                businessName={business.name}
                isAppointment={business.business_type === "barber"}
              />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      )}

      <div className="flex gap-2">
        <Link href="/dashboard/catalog" className={cn(buttonVariants())}>
          Kataloğu Düzenle
        </Link>
        {business.booking_enabled !== false && (
          <Link href="/dashboard/appointments" className={cn(buttonVariants({ variant: "outline" }))}>
            Tüm Randevular
          </Link>
        )}
      </div>
      <QrCodeCard slug={business.slug} />

      {user?.email && (
        <DangerZone businessId={business.id} businessSlug={business.slug} userEmail={user.email} />
      )}
    </div>
  );
}
