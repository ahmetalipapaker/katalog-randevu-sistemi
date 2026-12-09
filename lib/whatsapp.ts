// Builds wa.me links so the business can message a customer from its own WhatsApp.

/** Normalizes a Turkish phone number to WhatsApp's "905321234567" form. Returns null if it doesn't look valid. */
export function toWhatsAppNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("90") && digits.length === 12) return digits;
  if (digits.startsWith("0") && digits.length === 11) return `9${digits}`;
  if (digits.length === 10 && digits.startsWith("5")) return `90${digits}`;
  // Foreign numbers written with a country code: accept anything plausible.
  if (raw.trim().startsWith("+") && digits.length >= 10 && digits.length <= 15) return digits;
  return null;
}

const MONTHS = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
];

/** "2026-12-12" → "12 Aralık" */
export function formatDayMonth(dateISO: string): string {
  const [, m, d] = dateISO.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

export function buildStatusMessage(opts: {
  status: "confirmed" | "cancelled";
  customerName: string;
  businessName: string;
  date: string;
  time: string;
  isAppointment: boolean;
  statusUrl: string;
}): string {
  const firstName = opts.customerName.trim().split(/\s+/)[0] ?? "";
  const kind = opts.isAppointment ? "randevun" : "rezervasyonun";
  const when = `${formatDayMonth(opts.date)} ${opts.time.slice(0, 5)}`;
  const greeting = `Merhaba ${firstName}, ${opts.businessName} olarak yazıyoruz.`;
  if (opts.status === "confirmed") {
    return `${greeting} ${when} ${kind} onaylandı, seni bekliyoruz. Detaylar ve iptal için: ${opts.statusUrl}`;
  }
  return `${greeting} Üzgünüz, ${when} ${kind} iptal edildi. Başka bir saat için sayfamızdan yeniden seçebilirsin.`;
}

export function buildWhatsAppLink(number: string, message: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
