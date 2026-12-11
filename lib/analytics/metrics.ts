// Period maths and summaries for the Analiz page. Pure functions on plain
// rows so they are unit-tested (metrics.test.ts); the data loader in
// lib/data/analytics.ts only fetches rows and calls these.

export type PeriodKey = "week" | "month" | "last_month" | "90d";

export const PERIOD_LABELS: Record<PeriodKey, string> = {
  week: "Son 7 gün",
  month: "Bu ay",
  last_month: "Geçen ay",
  "90d": "Son 3 ay",
};

export type Period = {
  key: PeriodKey;
  /** Inclusive start date, exclusive end date (YYYY-MM-DD, Istanbul). */
  start: string;
  end: string;
  prevStart: string;
  prevEnd: string;
  compareLabel: string;
};

export function addDays(dateISO: string, days: number): string {
  const d = new Date(`${dateISO}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysInRange(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d < end; d = addDays(d, 1)) out.push(d);
  return out;
}

function monthStart(dateISO: string): string {
  return `${dateISO.slice(0, 8)}01`;
}

function prevMonthStart(dateISO: string): string {
  const d = new Date(`${monthStart(dateISO)}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 1);
  return d.toISOString().slice(0, 10);
}

export function parsePeriodKey(raw: string | undefined): PeriodKey {
  return raw === "week" || raw === "last_month" || raw === "90d" ? raw : "month";
}

export function resolvePeriod(key: PeriodKey, today: string): Period {
  const tomorrow = addDays(today, 1);
  switch (key) {
    case "week":
      return {
        key,
        start: addDays(today, -6),
        end: tomorrow,
        prevStart: addDays(today, -13),
        prevEnd: addDays(today, -6),
        compareLabel: "önceki 7 güne göre",
      };
    case "90d":
      return {
        key,
        start: addDays(today, -89),
        end: tomorrow,
        prevStart: addDays(today, -179),
        prevEnd: addDays(today, -89),
        compareLabel: "önceki 3 aya göre",
      };
    case "last_month": {
      const start = prevMonthStart(today);
      return {
        key,
        start,
        end: monthStart(today),
        prevStart: prevMonthStart(start),
        prevEnd: start,
        compareLabel: "bir önceki aya göre",
      };
    }
    default: {
      // Month to date vs the same days of last month, so mid-month numbers compare fairly.
      const start = monthStart(today);
      const prevStart = prevMonthStart(today);
      const elapsed = daysInRange(start, tomorrow).length;
      const prevLength = daysInRange(prevStart, start).length;
      return {
        key: "month",
        start,
        end: tomorrow,
        prevStart,
        prevEnd: addDays(prevStart, Math.min(elapsed, prevLength)),
        compareLabel: "geçen ayın aynı günlerine göre",
      };
    }
  }
}

export function weekdayOf(dateISO: string): number {
  return new Date(`${dateISO}T12:00:00Z`).getUTCDay();
}

/** Percent change, or null when there's no baseline to compare with. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

// ---------------------------------------------------------------------------
// Bookings

export type BookingRow = {
  status: "pending" | "confirmed" | "cancelled";
  customer_phone: string;
  appointment_date: string;
  appointment_time: string;
  created_at: string;
  confirmed_at?: string | null;
};

export type BookingSummary = {
  /** Non-cancelled bookings whose time has come. */
  booked: number;
  cancelled: number;
  cancelRate: number | null;
  repeatCustomers: number;
  customers: number;
  daily: Record<string, number>;
  heat: number[][];
  topHours: { hour: string; count: number }[];
  /** Median hours between booking and confirmation, when known. */
  confirmHours: number | null;
};

export function summarizeBookings(
  rows: BookingRow[],
  range: { start: string; end: string },
  now: { date: string; minutes: number }
): BookingSummary {
  const happened = (r: BookingRow) =>
    r.appointment_date < now.date ||
    (r.appointment_date === now.date &&
      Number(r.appointment_time.slice(0, 2)) * 60 + Number(r.appointment_time.slice(3, 5)) <= now.minutes);

  const inRange = rows.filter((r) => r.appointment_date >= range.start && r.appointment_date < range.end && happened(r));
  const live = inRange.filter((r) => r.status !== "cancelled");
  const cancelled = inRange.length - live.length;

  const daily: Record<string, number> = {};
  const heat = Array.from({ length: 7 }, () => Array(24).fill(0));
  const hours = new Map<string, number>();
  const phones = new Map<string, number>();
  for (const r of live) {
    daily[r.appointment_date] = (daily[r.appointment_date] ?? 0) + 1;
    const hour = Number(r.appointment_time.slice(0, 2));
    heat[weekdayOf(r.appointment_date)][hour] += 1;
    const label = `${String(hour).padStart(2, "0")}:00`;
    hours.set(label, (hours.get(label) ?? 0) + 1);
    const phone = r.customer_phone.replace(/\D/g, "").slice(-10);
    phones.set(phone, (phones.get(phone) ?? 0) + 1);
  }

  const waits = inRange
    .filter((r) => r.confirmed_at)
    .map((r) => (Date.parse(r.confirmed_at!) - Date.parse(r.created_at)) / 3_600_000)
    .filter((h) => h >= 0)
    .sort((a, b) => a - b);
  const confirmHours = waits.length >= 3 ? Math.round(waits[Math.floor(waits.length / 2)] * 10) / 10 : null;

  return {
    booked: live.length,
    cancelled,
    cancelRate: inRange.length >= 5 ? Math.round((cancelled / inRange.length) * 100) : null,
    repeatCustomers: [...phones.values()].filter((n) => n > 1).length,
    customers: phones.size,
    daily,
    heat,
    topHours: [...hours.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([hour, count]) => ({ hour, count })),
    confirmHours,
  };
}

// ---------------------------------------------------------------------------
// Page events (visits and actions)

export type EventCountRow = { day: string; hour: number; kind: string; source: string; n: number };

export type EventSummary = {
  visits: number;
  actions: Record<string, number>;
  sources: { key: string; count: number }[];
  daily: Record<string, number>;
  heat: number[][];
};

export function summarizeEvents(rows: EventCountRow[], range: { start: string; end: string }): EventSummary {
  const visits = { total: 0 };
  const actions: Record<string, number> = {};
  const sources = new Map<string, number>();
  const daily: Record<string, number> = {};
  const heat = Array.from({ length: 7 }, () => Array(24).fill(0));

  for (const r of rows) {
    if (r.day < range.start || r.day >= range.end) continue;
    const n = Number(r.n);
    if (r.kind === "visit") {
      visits.total += n;
      daily[r.day] = (daily[r.day] ?? 0) + n;
      heat[weekdayOf(r.day)][r.hour] += n;
      const key = r.source || "direct";
      sources.set(key, (sources.get(key) ?? 0) + n);
    } else {
      actions[r.kind] = (actions[r.kind] ?? 0) + n;
    }
  }

  return {
    visits: visits.total,
    actions,
    sources: [...sources.entries()].sort((a, b) => b[1] - a[1]).map(([key, count]) => ({ key, count })),
    daily,
    heat,
  };
}
