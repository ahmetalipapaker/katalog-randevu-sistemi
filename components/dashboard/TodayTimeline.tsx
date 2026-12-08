"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { DEFAULT_WORKING_HOURS, SLOT_STEP_MINUTES, timeToMinutes, type DayHours } from "@/lib/working-hours";
import type { AppointmentStatus } from "@/lib/types/database";

export interface TimelineAppointment {
  id: string;
  start: string;
  end: string | null;
  status: AppointmentStatus;
  customerName: string;
}

function formatHour(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:00`;
}

export function TodayTimeline({
  appointments,
  hours,
}: {
  appointments: TimelineAppointment[];
  hours: DayHours;
}) {
  const [nowMinutes, setNowMinutes] = useState<number | null>(null);

  // Read the clock only after mount: the server may run in another time zone,
  // and rendering it on the server would cause a hydration mismatch.
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setNowMinutes(now.getHours() * 60 + now.getMinutes());
    };
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);

  const blocks = appointments.map((a) => {
    const start = timeToMinutes(a.start);
    const end = a.end ? timeToMinutes(a.end) : start + SLOT_STEP_MINUTES;
    return { ...a, startMin: start, endMin: Math.max(end, start + 15) };
  });

  // Closed days still draw the default window, so bookings made earlier stay visible.
  const dayWindow = hours ?? DEFAULT_WORKING_HOURS.mon!;
  const rangeStart = Math.min(
    Math.floor(timeToMinutes(dayWindow.open) / 60) * 60,
    ...blocks.map((b) => Math.floor(b.startMin / 60) * 60)
  );
  const rangeEnd = Math.max(
    Math.ceil(timeToMinutes(dayWindow.close) / 60) * 60,
    ...blocks.map((b) => Math.ceil(b.endMin / 60) * 60)
  );
  const span = rangeEnd - rangeStart;
  const pct = (m: number) => ((m - rangeStart) / span) * 100;

  // Greedy lane packing so overlapping bookings (different staff) don't hide each other.
  const laneEnds: number[] = [];
  const placed = blocks.map((b) => {
    let lane = laneEnds.findIndex((end) => end <= b.startMin);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(b.endMin);
    } else {
      laneEnds[lane] = b.endMin;
    }
    return { ...b, lane };
  });
  const laneCount = Math.max(1, laneEnds.length);
  const laneHeight = 100 / laneCount;

  const markStep = span > 12 * 60 ? 180 : 120;
  const hourMarks: number[] = [];
  for (let m = rangeStart; m <= rangeEnd; m += markStep) hourMarks.push(m);

  return (
    <div>
      <div
        className="relative rounded-lg bg-muted"
        style={{ height: `${Math.min(laneCount, 3) * 14 + 16}px` }}
      >
        <div className="absolute inset-x-0 bottom-2 top-2">
          {placed.map((b) => (
            <div
              key={b.id}
              title={`${b.start.slice(0, 5)} · ${b.customerName}`}
              className={cn("absolute rounded-[5px]", b.status === "pending" ? "bg-amber-400" : "bg-primary")}
              style={{
                left: `${pct(b.startMin)}%`,
                width: `max(${pct(b.endMin) - pct(b.startMin)}%, 6px)`,
                top: `${b.lane * laneHeight}%`,
                height: `calc(${laneHeight}% - 3px)`,
              }}
            />
          ))}
        </div>
        {nowMinutes !== null && nowMinutes >= rangeStart && nowMinutes <= rangeEnd && (
          <div
            aria-hidden
            className="absolute -bottom-1 -top-1 w-0.5 rounded-full bg-destructive"
            style={{ left: `${pct(nowMinutes)}%` }}
          />
        )}
      </div>
      <div className="relative mt-1 h-4 text-[11px] text-muted-foreground">
        {hourMarks.map((m, i) => (
          <span
            key={m}
            className={cn(
              "absolute",
              i === 0 ? "" : i === hourMarks.length - 1 && m === rangeEnd ? "-translate-x-full" : "-translate-x-1/2"
            )}
            style={{ left: `${pct(m)}%` }}
          >
            {formatHour(m)}
          </span>
        ))}
      </div>
      <div className="mt-2 flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" aria-hidden /> Onay bekliyor
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-primary" aria-hidden /> Onaylandı
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-0.5 rounded-full bg-destructive" aria-hidden /> Şu an
        </span>
        {!hours && <span className="ml-auto font-medium">Bugün kapalısın</span>}
      </div>
    </div>
  );
}
