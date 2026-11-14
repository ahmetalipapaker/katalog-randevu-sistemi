"use client";

import { updateAppointmentStatus } from "@/lib/actions/appointments";
import { Button } from "@/components/ui/button";
import type { AppointmentWithService } from "@/lib/data/appointments";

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

export function AppointmentRow({ appointment }: { appointment: AppointmentWithService }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div>
        <p className="font-medium">
          {formatTime(appointment.appointment_time)}
          {appointment.end_time ? ` – ${formatTime(appointment.end_time)}` : ""}
          {" · "}
          {appointment.customer_name}
        </p>
        <p className="text-sm text-muted-foreground">
          {appointment.services_or_items?.name ?? "Hizmet belirtilmemiş"}
          {appointment.staff?.name ? ` · ${appointment.staff.name}` : ""} · {appointment.customer_phone}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className={`rounded-full px-2 py-0.5 text-xs ${statusStyles[appointment.status]}`}>
          {statusLabels[appointment.status]}
        </span>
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
