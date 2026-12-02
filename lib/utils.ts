import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const priceFormatter = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

// "100 ₺", "95,50 ₺", "1.250 ₺"
export function formatPrice(price: number | string): string {
  return `${priceFormatter.format(Number(price))} ₺`;
}
