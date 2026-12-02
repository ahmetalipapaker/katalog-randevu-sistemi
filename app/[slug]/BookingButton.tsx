"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { getButtonRadiusClass } from "@/lib/business-presentation";
import { getBookingCtaLabel } from "@/lib/business-categories";
import { cn } from "@/lib/utils";
import { AppointmentModal } from "./AppointmentModal";
import type { Business, ServiceOrItem, Staff } from "@/lib/types/database";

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
  const label = getBookingCtaLabel(business);

  if (items.length === 0) return null;

  return (
    <>
      <Button
        size="lg"
        className={cn(
          "fixed bottom-6 left-1/2 -translate-x-1/2 shadow-lg transition-transform active:scale-95",
          getButtonRadiusClass(business.button_style)
        )}
        style={business.theme_color ? { backgroundColor: business.theme_color } : undefined}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      <AppointmentModal business={business} items={items} staff={staff} open={open} onOpenChange={setOpen} />
    </>
  );
}
