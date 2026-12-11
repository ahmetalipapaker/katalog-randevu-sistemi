// Small, dependency-free charts for the Analiz page. One series each, drawn
// in the brand primary; every mark carries a native tooltip and the data is
// repeated in a visually hidden table for screen readers.

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

const DAY_SHORT = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const DAY_LONG = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function shortDate(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function KpiCard({
  label,
  value,
  change,
  invert = false,
  hint,
}: {
  label: string;
  value: string;
  /** Percent change vs the comparison period, or null for no baseline. */
  change: number | null;
  /** True when going down is good (e.g. cancellations). */
  invert?: boolean;
  hint?: string;
}) {
  const good = change === null || change === 0 ? null : invert ? change < 0 : change > 0;
  const Icon = change === null || change === 0 ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      <p
        className={cn(
          "mt-1 flex items-center gap-1 text-xs",
          good === null ? "text-muted-foreground" : good ? "text-green-700" : "text-red-700"
        )}
      >
        <Icon className="h-3.5 w-3.5" aria-hidden />
        {change === null ? "Kıyas için veri yok" : `${change > 0 ? "+" : ""}%${change}`}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function DailyBars({
  days,
  values,
  unit,
}: {
  days: string[];
  values: Record<string, number>;
  unit: string;
}) {
  const max = Math.max(1, ...days.map((d) => values[d] ?? 0));
  const total = days.reduce((sum, d) => sum + (values[d] ?? 0), 0);
  const labelEvery = days.length > 31 ? 14 : days.length > 14 ? 7 : 1;

  if (total === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Bu dönemde henüz {unit} yok.</p>;
  }

  return (
    <figure>
      <div className="flex h-36 items-end gap-[2px]" role="img" aria-label={`Günlük ${unit} grafiği`}>
        {days.map((d) => {
          const v = values[d] ?? 0;
          return (
            <div key={d} className="group relative flex h-full flex-1 items-end" title={`${shortDate(d)}: ${v} ${unit}`}>
              <div
                className="w-full rounded-t-[4px] bg-primary transition-opacity group-hover:opacity-80"
                style={{ height: `${v === 0 ? 0 : Math.max(4, (v / max) * 100)}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex gap-[2px] border-t pt-1 text-[10px] text-muted-foreground">
        {days.map((d, i) => (
          <div key={d} className="flex-1 overflow-visible whitespace-nowrap">
            {i % labelEvery === 0 ? shortDate(d) : ""}
          </div>
        ))}
      </div>
      <table className="sr-only">
        <tbody>
          {days.map((d) => (
            <tr key={d}>
              <td>{shortDate(d)}</td>
              <td>{values[d] ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Weekday × hour grid, one hue light→dark by count. */
export function Heatmap({ grid, unit }: { grid: number[][]; unit: string }) {
  const hoursWithData = grid[0].map((_, h) => h).filter((h) => grid.some((row) => row[h] > 0));
  if (hoursWithData.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Henüz yeterli veri yok.</p>;
  }
  const first = Math.max(0, Math.min(...hoursWithData) - 1);
  const last = Math.min(23, Math.max(...hoursWithData) + 1);
  const hours = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const max = Math.max(1, ...grid.flat());

  let peak = { d: 0, h: 0, n: -1 };
  for (const d of DAY_ORDER) for (const h of hours) if (grid[d][h] > peak.n) peak = { d, h, n: grid[d][h] };

  return (
    <figure className="space-y-2">
      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-[2px] text-[10px] text-muted-foreground">
          <thead>
            <tr>
              <th />
              {hours.map((h) => (
                <th key={h} className="w-6 font-normal">
                  {h % 2 === 0 ? String(h).padStart(2, "0") : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DAY_ORDER.map((d) => (
              <tr key={d}>
                <th className="pr-1 text-left font-normal">{DAY_SHORT[d]}</th>
                {hours.map((h) => {
                  const n = grid[d][h];
                  return (
                    <td
                      key={h}
                      title={`${DAY_LONG[d]} ${String(h).padStart(2, "0")}:00 · ${n} ${unit}`}
                      className="h-6 w-6 rounded-[4px] bg-muted"
                    >
                      {n > 0 && (
                        <div
                          className="h-full w-full rounded-[4px] bg-primary"
                          style={{ opacity: 0.15 + 0.85 * (n / max) }}
                        />
                      )}
                      <span className="sr-only">{n}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="text-xs text-muted-foreground">
        En yoğun: <span className="font-medium text-foreground">{DAY_LONG[peak.d]} {String(peak.h).padStart(2, "0")}:00</span>{" "}
        ({peak.n} {unit}). Koyu kare = daha yoğun.
      </figcaption>
    </figure>
  );
}

export function RankedBars({
  entries,
  unit,
  empty = "Henüz yeterli veri yok.",
}: {
  entries: { name: string; count: number }[];
  unit: string;
  empty?: string;
}) {
  if (entries.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  const max = Math.max(1, ...entries.map((e) => e.count));
  return (
    <ul className="space-y-2">
      {entries.map((e) => (
        <li key={e.name} className="text-sm" title={`${e.name}: ${e.count} ${unit}`}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate">{e.name}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">{e.count}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-muted">
            <div
              className="h-2 rounded-full bg-primary"
              style={{ width: `${e.count === 0 ? 0 : Math.max(3, (e.count / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Funnel({ steps }: { steps: { label: string; value: number }[] }) {
  const top = Math.max(1, steps[0]?.value ?? 1);
  // Visits only started being counted recently, so later steps can outnumber them for a while.
  const overflow = steps.some((s) => s.value > top);
  return (
    <div className="space-y-2">
    <ol className="space-y-2">
      {steps.map((s, i) => {
        const pct = Math.min(100, Math.round((s.value / top) * 100));
        return (
          <li key={s.label} className="text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <span>{s.label}</span>
              <span className="tabular-nums">
                <span className="font-semibold">{s.value}</span>
                {i > 0 && !overflow && <span className="ml-1 text-xs text-muted-foreground">(%{pct})</span>}
              </span>
            </div>
            <div className="mt-1 h-3 rounded-[4px] bg-muted">
              <div className="h-3 rounded-[4px] bg-primary" style={{ width: `${s.value === 0 ? 0 : Math.max(2, pct)}%` }} />
            </div>
          </li>
        );
      })}
    </ol>
    {overflow && (
      <p className="text-xs text-muted-foreground">
        Ziyaret sayımı yeni başladı; daha önceki kayıtlar da sayıldığı için oranlar birkaç gün içinde oturacak.
      </p>
    )}
    </div>
  );
}
