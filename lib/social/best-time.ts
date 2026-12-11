import { WEEKDAY_NAMES } from "./ideas";
import type { BusinessType } from "@/lib/types/database";

/** grid[weekday][hour] = how many times customers showed interest then (Istanbul time). */
export type InterestGrid = number[][];

export function emptyGrid(): InterestGrid {
  return Array.from({ length: 7 }, () => Array(24).fill(0));
}

const MIN_SIGNAL = 15;

/**
 * Suggests when to post: a little before the busiest day/hour, so the post
 * is fresh in feeds when people are deciding. Falls back to a sensible
 * default per business type when there's too little data.
 */
export function suggestPostTime(grid: InterestGrid | null, businessType: BusinessType): string {
  const total = grid ? grid.flat().reduce((a, b) => a + b, 0) : 0;
  if (!grid || total < MIN_SIGNAL) {
    return businessType === "barber"
      ? "Perşembe ya da Cuma akşamı 19:00 civarı paylaş; hafta sonu randevusu düşünenler o saatlerde bakıyor."
      : "Hafta içi 11:00 ya da 17:00 civarı paylaş; öğle ve akşam molası öncesi en çok o saatlerde bakılıyor.";
  }

  let best = { day: 0, hour: 0, n: -1 };
  for (let day = 0; day < 7; day++) {
    for (let hour = 0; hour < 24; hour++) {
      // Smooth over neighbouring hours so one odd spike doesn't win.
      const n = grid[day][hour] + 0.5 * ((grid[day][hour - 1] ?? 0) + (grid[day][hour + 1] ?? 0));
      if (n > best.n) best = { day, hour, n };
    }
  }
  const postHour = Math.max(7, best.hour - 2);
  return `Müşterilerin en çok ${WEEKDAY_NAMES[best.day]} ${String(best.hour).padStart(2, "0")}:00 civarı ilgileniyor. Paylaşımı ${WEEKDAY_NAMES[best.day]} ${String(postHour).padStart(2, "0")}:00 gibi yap.`;
}
