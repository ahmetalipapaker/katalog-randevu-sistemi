import { redirect } from "next/navigation";
import Link from "next/link";
import { format, addDays, parseISO } from "date-fns";
import { getCurrentBusiness } from "@/lib/data/business";
import { getAppointmentsForDate } from "@/lib/data/appointments";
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

  const appointments = await getAppointmentsForDate(business.id, selectedDate);
  const active = appointments.filter((a) => a.status !== "cancelled");
  const cancelled = appointments.filter((a) => a.status === "cancelled");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Randevular"
        description={
          business.business_type === "barber"
            ? "Gelen randevuları gün gün gör, onayla ya da iptal et."
            : "Gelen rezervasyonları gün gün gör, onayla ya da iptal et."
        }
      />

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
          <p className="px-4 py-6 text-sm text-muted-foreground">Bu tarihte randevu yok.</p>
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
