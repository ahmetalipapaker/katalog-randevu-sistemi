"use client";

import { updateAppointmentStatus } from "@/lib/actions/appointments";
import { Button } from "@/components/ui/button";
import type { AppointmentWithService } from "@/lib/data/appointments";
import { buildStatusMessage, buildWhatsAppLink, toWhatsAppNumber } from "@/lib/whatsapp";

function formatTime(time: string) {
  return time.slice(0, 5);
}

const statusLabels: Record<string, string> = {
  pending: "Onay Bekliyor",
  confirmed: "Onaylandı",
  cancelled: "İptal Edildi",
};

const statusStyles: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  confirmed: "bg-green-100 text-green-800",
  cancelled: "bg-muted text-muted-foreground",
};

function WhatsAppNotifyButton({
  appointment,
  businessName,
  isAppointment,
}: {
  appointment: AppointmentWithService;
  businessName: string;
  isAppointment: boolean;
}) {
  const number = toWhatsAppNumber(appointment.customer_phone);
  if (!number || appointment.status === "pending") return null;
  const status = appointment.status as "confirmed" | "cancelled";

  function open() {
    const message = buildStatusMessage({
      status,
      customerName: appointment.customer_name,
      businessName,
      date: appointment.appointment_date,
      time: appointment.appointment_time,
      isAppointment,
      statusUrl: `${window.location.origin}/randevu/${appointment.id}`,
    });
    window.open(buildWhatsAppLink(number!, message), "_blank", "noopener,noreferrer");
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={open}
      title={status === "confirmed" ? "Müşteriye onay mesajı gönder" : "Müşteriye iptal mesajı gönder"}
      className="gap-1.5 border-[#25D366]/50 text-[#128C7E] hover:bg-[#25D366]/10 hover:text-[#128C7E]"
    >
      <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 fill-current">
        <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.04 21.5h-.01a9.4 9.4 0 0 1-4.8-1.31l-.34-.2-3.57.93.95-3.48-.22-.36a9.43 9.43 0 0 1-1.45-5.03c0-5.2 4.24-9.44 9.45-9.44 2.52 0 4.89.98 6.67 2.77a9.38 9.38 0 0 1 2.76 6.68c0 5.21-4.24 9.44-9.44 9.44zm8.04-17.48A11.3 11.3 0 0 0 12.04.7C5.77.7.66 5.8.66 12.08c0 2 .52 3.96 1.52 5.69L.56 23.7l6.05-1.59a11.36 11.36 0 0 0 5.43 1.38h.01c6.27 0 11.38-5.1 11.38-11.38 0-3.04-1.18-5.9-3.33-8.05z" />
      </svg>
      <span className="hidden sm:inline">Haber ver</span>
    </Button>
  );
}

export function AppointmentRow({
  appointment,
  businessName,
  isAppointment,
  dateLabel,
}: {
  appointment: AppointmentWithService;
  businessName: string;
  isAppointment: boolean;
  /** Shown before the time in lists that span several days ("Yarın", "12 Aralık Cuma"). */
  dateLabel?: string;
}) {
  return (
    <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <p className="font-medium">
          {dateLabel && <span className="text-primary">{dateLabel} · </span>}
          {formatTime(appointment.appointment_time)}
          {appointment.end_time ? ` – ${formatTime(appointment.end_time)}` : ""}
          {" · "}
          {appointment.customer_name}
        </p>
        <p className="text-sm text-muted-foreground">
          {[appointment.services_or_items?.name, appointment.staff?.name, appointment.customer_phone]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <span className={`rounded-full px-2 py-0.5 text-xs ${statusStyles[appointment.status]}`}>
          {statusLabels[appointment.status]}
        </span>
        <WhatsAppNotifyButton appointment={appointment} businessName={businessName} isAppointment={isAppointment} />
        {appointment.status === "pending" && (
          <form action={updateAppointmentStatus.bind(null, appointment.id, "confirmed")}>
            <Button type="submit" size="sm">
              Onayla
            </Button>
          </form>
        )}
        {appointment.status !== "cancelled" && (
          <form
            action={updateAppointmentStatus.bind(null, appointment.id, "cancelled")}
            onSubmit={(e) => {
              if (!confirm("Bu randevu iptal edilsin mi?")) e.preventDefault();
            }}
          >
            <Button type="submit" size="sm" variant="ghost" className="text-destructive hover:text-destructive">
              İptal Et
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
