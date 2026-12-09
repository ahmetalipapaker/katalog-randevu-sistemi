"use client";

import { useEffect, useState, useTransition } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { getBrandStyle, getButtonRadiusClass } from "@/lib/business-presentation";
import { getHoursForDate, getWorkingHours } from "@/lib/working-hours";
import { getAvailableSlots, createBooking, type BookingActionState } from "@/lib/actions/public-booking";
import type { Business, ServiceOrItem, Staff } from "@/lib/types/database";

interface AppointmentModalProps {
  business: Business;
  items: ServiceOrItem[];
  staff: Staff[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// The customer's local date; toISOString() would give UTC's date, which is
// still "yesterday" between 00:00 and 03:00 in Turkey.
function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

const initialState: BookingActionState = { error: null };

export function AppointmentModal({ business, items, staff, open, onOpenChange }: AppointmentModalProps) {
  const isBarber = business.business_type === "barber";
  const hasStaff = staff.length > 0;
  // Dialogs portal to <body>, outside the page wrapper that sets the brand variables.
  const brandStyle = getBrandStyle(business.theme_color);
  const sheetClass =
    "sheet-up max-sm:bottom-0 max-sm:top-auto max-sm:w-full max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-b-none max-sm:max-h-[90vh]";

  const [serviceId, setServiceId] = useState<string>(items[0]?.id ?? "");
  const [staffId, setStaffId] = useState<string>(staff[0]?.id ?? "");
  const [date, setDate] = useState(todayISO());
  const [slots, setSlots] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [result, setResult] = useState<BookingActionState>(initialState);
  const [confirmedAppointmentId, setConfirmedAppointmentId] = useState<string | null>(null);
  const [isLoadingSlots, startLoadingSlots] = useTransition();
  const [isSubmitting, startSubmitting] = useTransition();

  const selectedService = items.find((i) => i.id === serviceId);
  const durationMinutes = isBarber ? selectedService?.duration_minutes ?? 30 : 30;

  useEffect(() => {
    if (!open) return;
    if (isBarber && !serviceId) return;
    if (hasStaff && !staffId) return;

    setSelectedSlot(null);
    startLoadingSlots(async () => {
      const availableSlots = await getAvailableSlots(
        business.id,
        hasStaff ? staffId : null,
        date,
        durationMinutes,
        isBarber
      );
      setSlots(availableSlots);
    });
  }, [open, date, serviceId, staffId, hasStaff, durationMinutes, isBarber, business.id]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSlot) return;

    startSubmitting(async () => {
      const response = await createBooking({
        businessId: business.id,
        serviceId: isBarber ? serviceId : null,
        staffId: hasStaff ? staffId : null,
        date,
        time: selectedSlot,
        customerName,
        customerPhone,
      });

      setResult(response);
      if (!response.error && response.appointmentId) {
        setConfirmedAppointmentId(response.appointmentId);
        setSelectedSlot(null);
        setCustomerName("");
        setCustomerPhone("");
        setResult(initialState);
      }
    });
  }

  function handleClose(next: boolean) {
    if (!next) setConfirmedAppointmentId(null);
    onOpenChange(next);
  }

  if (confirmedAppointmentId) {
    const cancelUrl = typeof window !== "undefined" ? `${window.location.origin}/randevu/${confirmedAppointmentId}` : "";
    return (
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent style={brandStyle} className={sheetClass}>
          <DialogHeader>
            <DialogTitle>{isBarber ? "Randevunuz Alındı" : "Rezervasyonunuz Alındı"}</DialogTitle>
            <DialogDescription>
              Onaylanıp onaylanmadığını aşağıdaki linkten takip edebilirsin; işletme sana WhatsApp&apos;tan da haber
              verebilir. Linki kaydet: plan değişirse oradan iptal edebilirsin (saatine 24 saatten fazla varken).
            </DialogDescription>
          </DialogHeader>
          <a
            href={`/randevu/${confirmedAppointmentId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="block break-all text-sm text-primary underline"
          >
            {cancelUrl}
          </a>
          <Button type="button" className="w-full" onClick={() => handleClose(false)}>
            Kapat
          </Button>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent style={brandStyle} className={sheetClass}>
        <DialogHeader>
          <DialogTitle>{isBarber ? "Randevu Al" : "Masa Ayırt"}</DialogTitle>
          <DialogDescription>
            {isBarber
              ? "Hizmet, tarih ve saat seçerek randevunuzu oluşturun."
              : "Tarih ve saat seçerek masanızı ayırtın."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {hasStaff && (
            <div className="space-y-1">
              <Label htmlFor="staff">Çalışan</Label>
              <select
                id="staff"
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {staff.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isBarber && (
            <div className="space-y-1">
              <Label htmlFor="service">Hizmet</Label>
              <select
                id="service"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                    {item.duration_minutes ? ` (${item.duration_minutes} dk)` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="date">Tarih</Label>
            <Input
              id="date"
              type="date"
              min={todayISO()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1">
            <Label>Saat</Label>
            {isLoadingSlots ? (
              <p className="text-sm text-muted-foreground">Uygun saatler yükleniyor...</p>
            ) : slots.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {getHoursForDate(getWorkingHours(business.working_hours), date)
                  ? "Bu tarihte uygun saat yok."
                  : "Bu gün kapalıyız. Başka bir tarih seçebilirsin."}
              </p>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {slots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                    className={cn(
                      "rounded-md border px-2 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selectedSlot === slot
                        ? "border-primary bg-primary text-primary-foreground"
                        : "hover:bg-accent"
                    )}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="customer_name">Ad Soyad</Label>
            <Input
              id="customer_name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="customer_phone">Telefon</Label>
            <Input
              id="customer_phone"
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              required
            />
          </div>

          {result.error && <p className="text-sm text-destructive">{result.error}</p>}

          <Button
            type="submit"
            className={cn("w-full", getButtonRadiusClass(business.button_style))}
            disabled={!selectedSlot || isSubmitting}
          >
            {isSubmitting ? "Gönderiliyor..." : isBarber ? "Randevuyu Onayla" : "Rezervasyonu Tamamla"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
