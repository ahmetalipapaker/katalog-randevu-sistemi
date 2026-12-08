"use client";

import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  TIME_OPTIONS,
  WEEKDAYS,
  timeToMinutes,
  type DayKey,
  type WorkingHours,
} from "@/lib/working-hours";
import { cn } from "@/lib/utils";

const selectClass =
  "h-9 rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40";

export function WorkingHoursEditor({ initial }: { initial: WorkingHours }) {
  const [hours, setHours] = useState<WorkingHours>(initial);
  // Remembers each day's last times, so switching a day off and on again
  // doesn't reset them.
  const [lastOpen, setLastOpen] = useState<Record<DayKey, { open: string; close: string }>>(
    () =>
      Object.fromEntries(
        WEEKDAYS.map(({ key }) => [key, initial[key] ?? { open: "09:00", close: "19:00" }])
      ) as Record<DayKey, { open: string; close: string }>
  );

  function setDay(key: DayKey, value: { open: string; close: string } | null) {
    setHours((prev) => ({ ...prev, [key]: value }));
    if (value) setLastOpen((prev) => ({ ...prev, [key]: value }));
  }

  function copyToAll(key: DayKey) {
    const source = hours[key];
    setHours(Object.fromEntries(WEEKDAYS.map((d) => [d.key, source])) as WorkingHours);
    if (source) {
      setLastOpen(Object.fromEntries(WEEKDAYS.map((d) => [d.key, source])) as Record<DayKey, { open: string; close: string }>);
    }
  }

  return (
    <div className="space-y-2">
      <div>
        <Label>Çalışma Saatleri</Label>
        <p className="text-xs text-muted-foreground">Müşteriler sadece bu saatler arasında rezervasyon yapabilir.</p>
      </div>
      <div className="divide-y rounded-md border">
        {WEEKDAYS.map(({ key, label }, index) => {
          const day = hours[key];
          const invalid = day && timeToMinutes(day.close) <= timeToMinutes(day.open);
          return (
            <div key={key} className="space-y-1 px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <Switch
                  id={`day-${key}`}
                  checked={!!day}
                  onCheckedChange={(on) => setDay(key, on ? lastOpen[key] : null)}
                  aria-label={`${label} açık`}
                />
                <label htmlFor={`day-${key}`} className="w-20 text-sm font-medium">
                  {label}
                </label>
                {day ? (
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label={`${label} açılış`}
                      value={day.open}
                      onChange={(e) => setDay(key, { ...day, open: e.target.value })}
                      className={selectClass}
                    >
                      {TIME_OPTIONS.slice(0, -1).map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <span className="text-muted-foreground">–</span>
                    <select
                      aria-label={`${label} kapanış`}
                      value={day.close}
                      onChange={(e) => setDay(key, { ...day, close: e.target.value })}
                      className={cn(selectClass, invalid && "border-destructive")}
                    >
                      {TIME_OPTIONS.slice(1).map((t) => (
                        <option key={t} value={t}>
                          {t === "24:00" ? "24:00 (gece yarısı)" : t}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">Kapalı</span>
                )}
                {index === 0 && (
                  <button
                    type="button"
                    onClick={() => copyToAll(key)}
                    className="ml-auto text-xs text-primary underline-offset-2 hover:underline"
                  >
                    Tüm günlere uygula
                  </button>
                )}
              </div>
              {invalid && <p className="text-xs text-destructive">Kapanış, açılıştan sonra olmalı.</p>}
            </div>
          );
        })}
      </div>
      <input type="hidden" name="working_hours" value={JSON.stringify(hours)} />
    </div>
  );
}
