"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { getButtonRadiusClass } from "@/lib/business-presentation";
import { getBookingCtaLabel } from "@/lib/business-categories";
import { CLOSE_TIME_MINUTES, SLOT_STEP_MINUTES } from "@/lib/availability";
import { cn } from "@/lib/utils";
import { AppointmentModal } from "./AppointmentModal";
import type { Business, ServiceOrItem, Staff } from "@/lib/types/database";

const closeLabel = `${String(Math.floor(CLOSE_TIME_MINUTES / 60)).padStart(2, "0")}:${String(CLOSE_TIME_MINUTES % 60).padStart(2, "0")}`;

export function BookingButton({
  business,
  items,
  staff,
}: {
  business: Business;
  items: ServiceOrItem[];
  staff: Staff[];
}) {
  const [open, setOpen] = useState(false);
  const [availability, setAvailability] = useState<string | null>(null);
  const label = getBookingCtaLabel(business);

  // Uses the customer's clock, not the server's, so "today" matches theirs.
  useEffect(() => {
    const now = new Date();
    const minutes = now.getHours() * 60 + now.getMinutes();
    setAvailability(
      minutes < CLOSE_TIME_MINUTES - SLOT_STEP_MINUTES
        ? `Bugün ${closeLabel}'a kadar saat seçebilirsin`
        : "Bugün için saatler doldu, yarına ayırtabilirsin"
    );
  }, []);

  if (items.length === 0) return null;

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="fade-up mx-auto flex max-w-lg items-center gap-3 rounded-2xl border bg-card p-2 pl-4 shadow-lg">
          <p className="min-w-0 flex-1 text-xs leading-snug text-muted-foreground">
            {availability ?? "Saat seçmek için dokun"}
          </p>
          <Button
            size="lg"
            className={cn("attention-pulse shrink-0 px-6", getButtonRadiusClass(business.button_style))}
            onClick={() => setOpen(true)}
          >
            {label}
          </Button>
        </div>
      </div>
      <AppointmentModal business={business} items={items} staff={staff} open={open} onOpenChange={setOpen} />
    </>
  );
}
