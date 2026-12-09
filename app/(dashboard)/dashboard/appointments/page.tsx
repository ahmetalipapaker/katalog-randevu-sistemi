import { redirect } from "next/navigation";
import Link from "next/link";
import { format, addDays, parseISO } from "date-fns";
import { getCurrentBusiness } from "@/lib/data/business";
import { getAppointmentsForDate, getUpcomingAppointments, type AppointmentWithService } from "@/lib/data/appointments";
import { dayLabel, isUpcoming } from "@/lib/date-labels";
import { nowInIstanbul } from "@/lib/working-hours";
import { DatePicker } from "@/components/appointments/DatePicker";
import { AppointmentRow } from "@/components/appointments/AppointmentRow";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { cn } from "@/lib/utils";

function todayISO() {
  return nowInIstanbul().date;
}

export default async function AppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const business = await getCurrentBusiness();
  if (!business) redirect("/dashboard/kilavuz");

  const { date } = await searchParams;
  const selectedDate = date ?? todayISO();
  const parsedDate = parseISO(selectedDate);
  const prevDate = format(addDays(parsedDate, -1), "yyyy-MM-dd");
  const nextDate = format(addDays(parsedDate, 1), "yyyy-MM-dd");

  const now = nowInIstanbul();
  const [appointments, upcomingAll] = await Promise.all([
    getAppointmentsForDate(business.id, selectedDate),
    getUpcomingAppointments(business.id, now.date),
  ]);
  const active = appointments.filter((a) => a.status !== "cancelled");
  const cancelled = appointments.filter((a) => a.status === "cancelled");

  // Stays listed until the booking's start time passes.
  const upcoming = upcomingAll.filter((a) => isUpcoming(a.appointment_date, a.appointment_time, now));
  const pending = upcoming.filter((a) => a.status === "pending");
  const confirmedByDay = new Map<string, AppointmentWithService[]>();
  for (const a of upcoming) {
    if (a.status !== "confirmed") continue;
    confirmedByDay.set(a.appointment_date, [...(confirmedByDay.get(a.appointment_date) ?? []), a]);
  }

  const isAppointment = business.business_type === "barber";
  const noun = isAppointment ? "randevu" : "rezervasyon";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Randevular"
        description="Onay bekleyenler en üstte. Onayladıkların saati gelene kadar yaklaşanlarda durur."
      />

      {pending.length > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-sm font-medium">
            <span className="h-2 w-2 rounded-full bg-yellow-500" aria-hidden />
            Onay bekleyenler ({pending.length})
          </h2>
          <div className="divide-y rounded-lg border border-yellow-300/70 bg-card">
            {pending.map((appointment) => (
              <AppointmentRow
                key={appointment.id}
                appointment={appointment}
                businessName={business.name}
                isAppointment={isAppointment}
                dateLabel={dayLabel(appointment.appointment_date, now.date)}
              />
            ))}
          </div>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-sm font-medium">Yaklaşan onaylı {noun}lar</h2>
        {confirmedByDay.size === 0 ? (
          <p className="rounded-lg border bg-card px-4 py-4 text-sm text-muted-foreground">
            Henüz onaylanmış yaklaşan {noun} yok. Onayladıkların saati gelene kadar burada durur.
          </p>
        ) : (
          <div className="divide-y rounded-lg border bg-card">
            {[...confirmedByDay].map(([day, list]) => (
              <div key={day}>
                <p className="bg-muted/50 px-4 py-1.5 text-xs font-medium text-muted-foreground">
                  {dayLabel(day, now.date)}
                </p>
                <div className="divide-y">
                  {list.map((appointment) => (
                    <AppointmentRow
                      key={appointment.id}
                      appointment={appointment}
                      businessName={business.name}
                      isAppointment={isAppointment}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3 border-t pt-6">
        <h2 className="text-sm font-medium">Gün gün takvim</h2>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/dashboard/appointments?date=${prevDate}`}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          ← Önceki Gün
        </Link>
        <DatePicker date={selectedDate} />
        <Link
          href={`/dashboard/appointments?date=${nextDate}`}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          Sonraki Gün →
        </Link>
      </div>

      <div className="divide-y rounded-lg border">
        {active.length === 0 && (
          <p className="px-4 py-6 text-sm text-muted-foreground">Bu tarihte {noun} yok.</p>
        )}
        {active.map((appointment) => (
          <AppointmentRow
                key={appointment.id}
                appointment={appointment}
                businessName={business.name}
                isAppointment={business.business_type === "barber"}
              />
        ))}
      </div>

      </section>

      {cancelled.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-medium text-muted-foreground">İptal Edilenler</h2>
          <div className="divide-y rounded-lg border opacity-60">
            {cancelled.map((appointment) => (
              <AppointmentRow
                key={appointment.id}
                appointment={appointment}
                businessName={business.name}
                isAppointment={business.business_type === "barber"}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
