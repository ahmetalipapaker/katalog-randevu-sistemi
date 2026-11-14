import { notFound } from "next/navigation";
import { getAppointmentForCancellation } from "@/lib/data/public";
import { CancelButton } from "./CancelButton";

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

export default async function AppointmentCancellationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const appointment = await getAppointmentForCancellation(id);
  if (!appointment) notFound();

  return (
    <div className="mx-auto min-h-screen max-w-md px-4 py-10">
      <div className="space-y-4 rounded-lg border p-6">
        <div>
          <h1 className="text-lg font-semibold">{appointment.businessName}</h1>
          {appointment.serviceName && <p className="text-sm text-muted-foreground">{appointment.serviceName}</p>}
        </div>

        <p className="text-sm">
          {appointment.appointmentDate} · {appointment.appointmentTime.slice(0, 5)}
        </p>

        <span className={`inline-block rounded-full px-2 py-0.5 text-xs ${statusStyles[appointment.status]}`}>
          {statusLabels[appointment.status]}
        </span>

        {appointment.status === "cancelled" ? null : appointment.canCancel ? (
          <CancelButton appointmentId={appointment.id} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Randevunuza 24 saatten az kaldığı için online iptal edemezsiniz. Lütfen işletmeyle iletişime geçin.
          </p>
        )}
      </div>
    </div>
  );
}
