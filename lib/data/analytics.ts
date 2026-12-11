import { nowInIstanbul } from "@/lib/working-hours";

// Months start at midnight Istanbul time, not at the server's UTC midnight.
// The Analiz page itself is built in lib/data/analytics-report.ts.
export function istanbulMonthStart(): { date: string; timestamp: string } {
  const date = `${nowInIstanbul().date.slice(0, 8)}01`;
  return { date, timestamp: `${date}T00:00:00+03:00` };
}
