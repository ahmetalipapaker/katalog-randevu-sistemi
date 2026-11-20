import { redirect } from "next/navigation";
import Link from "next/link";
import { format, addDays, parseISO } from "date-fns";
import { getCurrentBusiness } from "@/lib/data/business";
import { getAppointmentsForDate } from "@/lib/data/appointments";
import { createClient } from "@/lib/supabase/server";
import { DatePicker } from "@/components/appointments/DatePicker";
import { AppointmentRow } from "@/components/appointments/AppointmentRow";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { cn } from "@/lib/utils";

function todayISO() {
  return format(new Date(), "yyyy-MM-dd");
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

  // Marks "no unseen appointments" for the Sidebar badge. A plain write from
  // a Server Component is unusual, but this one is idempotent and has no
  // user-facing feedback to wire up, so a Server Action would be overkill.
  const supabase = await createClient();
  await supabase
    .from("businesses")
    .update({ appointments_last_viewed_at: new Date().toISOString() })
    .eq("id", business.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Randevular"
        description={
          business.business_type === "barber"
            ? "Günlük randevu akışınızı buradan yönetin."
            : "Günlük masa rezervasyonlarınızı buradan yönetin."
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
          <AppointmentRow key={appointment.id} appointment={appointment} />
        ))}
      </div>

      {cancelled.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-medium text-muted-foreground">İptal Edilenler</h2>
          <div className="divide-y rounded-lg border opacity-60">
            {cancelled.map((appointment) => (
              <AppointmentRow key={appointment.id} appointment={appointment} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
