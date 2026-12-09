"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, BellOff } from "lucide-react";
import { cn } from "@/lib/utils";

export const PUSH_STATUS_EVENT = "push-status-changed";

type Status = "unknown" | "on" | "off";

async function readStatus(): Promise<Status> {
  if (!("serviceWorker" in navigator) || !("Notification" in window)) return "off";
  if (Notification.permission !== "granted") return "off";
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  return sub ? "on" : "off";
}

/** Top-bar indicator: is this device getting new-booking notifications? */
export function PushStatusBell() {
  const [status, setStatus] = useState<Status>("unknown");

  useEffect(() => {
    const refresh = () => readStatus().then(setStatus).catch(() => setStatus("off"));
    refresh();
    window.addEventListener(PUSH_STATUS_EVENT, refresh);
    return () => window.removeEventListener(PUSH_STATUS_EVENT, refresh);
  }, []);

  if (status === "unknown") return null;
  const on = status === "on";
  const label = on ? "Bildirimler bu cihazda açık" : "Bildirimler bu cihazda kapalı";

  return (
    <Link
      href="/dashboard/settings#bildirimler"
      title={label}
      aria-label={label}
      className={cn(
        "relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors",
        on ? "text-foreground hover:bg-accent" : "text-muted-foreground hover:bg-accent hover:text-foreground"
      )}
    >
      {on ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
      <span
        className={cn(
          "absolute right-1 top-1 h-2 w-2 rounded-full ring-2 ring-card",
          on ? "bg-green-500" : "bg-muted-foreground/40"
        )}
      />
    </Link>
  );
}
