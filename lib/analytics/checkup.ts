// İşletme Check-up: finds real, number-backed problems and wins. Rules live
// here (unit-tested in checkup.test.ts) so nothing is invented; the AI only
// summarises these findings and the customers' comments afterwards.

import { percentChange, type BookingSummary, type EventSummary } from "./metrics";
import { sourceLabel } from "../page-sources";

export type CheckupLevel = "urgent" | "opportunity" | "good";

export type CheckupFinding = {
  id: string;
  level: CheckupLevel;
  title: string;
  detail: string;
  action?: { label: string; href: string };
};

export type CheckupInput = {
  businessType: "cafe" | "barber";
  bookingEnabled: boolean;
  compareLabel: string;
  bookings: BookingSummary;
  prevBookings: BookingSummary;
  /** Null when visit tracking isn't installed yet. */
  events: EventSummary | null;
  prevEvents: EventSummary | null;
  /** Upcoming bookings still pending more than 12 hours after they were made. */
  stalePending: number;
  closedWeekdays: number[];
  catalogHighTasks: number;
  catalogScore: number;
  profile: { logo: boolean; address: boolean; instagram: boolean; whatsapp: boolean; about: boolean };
};

const WEEKDAYS = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const ORDER: Record<CheckupLevel, number> = { urgent: 0, opportunity: 1, good: 2 };
export const MAX_FINDINGS = 9;

export function runCheckup(input: CheckupInput): CheckupFinding[] {
  const f: CheckupFinding[] = [];
  const noun = input.businessType === "barber" ? "randevu" : "rezervasyon";
  const b = input.bookings;
  const pb = input.prevBookings;
  const ev = input.events;
  const pev = input.prevEvents;

  // --- Randevular ---------------------------------------------------------
  if (input.bookingEnabled) {
    if (input.stalePending > 0) {
      f.push({
        id: "stale-pending",
        level: "urgent",
        title: `${input.stalePending} ${noun} 12 saatten uzun süredir onay bekliyor`,
        detail: "Cevap alamayan müşteri başka yere gidebilir. Hemen onayla ya da iptal et.",
        action: { label: "Randevulara git", href: "/dashboard/appointments" },
      });
    }

    const change = percentChange(b.booked, pb.booked);
    if (change !== null && pb.booked >= 5 && change <= -20) {
      f.push({
        id: "bookings-down",
        level: "urgent",
        title: `${noun.charAt(0).toUpperCase() + noun.slice(1)}ların %${Math.abs(change)} düştü`,
        detail: `${pb.booked} → ${b.booked} (${input.compareLabel}). Bir kampanya paylaşımı ya da öne çıkan ürün değişikliği toparlayabilir.`,
        action: { label: "Paylaşım hazırla", href: "/dashboard/paylasim" },
      });
    } else if (change !== null && pb.booked >= 5 && change >= 20) {
      f.push({
        id: "bookings-up",
        level: "good",
        title: `${noun.charAt(0).toUpperCase() + noun.slice(1)}ların %${change} arttı`,
        detail: `${pb.booked} → ${b.booked} (${input.compareLabel}). Ne yaptıysan devam et.`,
      });
    }

    if (b.cancelRate !== null && b.cancelRate >= 25) {
      f.push({
        id: "cancellations",
        level: "urgent",
        title: `Her ${Math.max(2, Math.round(100 / b.cancelRate))} ${noun}dan 1'i iptal oluyor (%${b.cancelRate})`,
        detail:
          "Onayladıktan sonra WhatsApp'tan kısa bir hatırlatma göndermek iptalleri azaltır. Sık iptal eden numaraları da not al.",
        action: { label: "Randevulara git", href: "/dashboard/appointments" },
      });
    }

    if (b.confirmHours !== null && b.confirmHours >= 6) {
      f.push({
        id: "slow-confirm",
        level: "urgent",
        title: `${noun.charAt(0).toUpperCase() + noun.slice(1)}ları ortalama ${b.confirmHours} saatte onaylıyorsun`,
        detail: "Müşteri cevap beklerken vazgeçebiliyor. Bildirimleri aç, bildirim gelince tek dokunuşla onayla.",
        action: { label: "Bildirimleri aç", href: "/dashboard/settings#bildirimler" },
      });
    } else if (b.confirmHours !== null && b.confirmHours <= 1) {
      f.push({
        id: "fast-confirm",
        level: "good",
        title: "Randevuları çok hızlı onaylıyorsun",
        detail: `Ortalama ${b.confirmHours} saat. Müşteri için büyük güven.`,
      });
    }

    if (b.customers >= 10) {
      const ratio = Math.round((b.repeatCustomers / b.customers) * 100);
      if (ratio < 10) {
        f.push({
          id: "low-repeat",
          level: "opportunity",
          title: "Müşterilerin pek geri gelmiyor",
          detail: `${b.customers} müşteriden sadece ${b.repeatCustomers} tanesi birden fazla geldi. İkinci gelişe küçük bir indirim ya da kart sistemi dene.`,
        });
      } else if (ratio >= 30) {
        f.push({
          id: "high-repeat",
          level: "good",
          title: `Müşterilerinin %${ratio}'i tekrar geliyor`,
          detail: "Sadık bir müşteri kitlen var; onlara teşekkür paylaşımı yapmayı unutma.",
        });
      }
    }
  }

  // --- Ziyaretler ----------------------------------------------------------
  if (ev) {
    if (ev.visits === 0) {
      f.push({
        id: "no-visits",
        level: "opportunity",
        title: "Bu dönemde sayfana kimse girmemiş",
        detail:
          "Linkini Instagram biyografine, WhatsApp durumuna ve Google Maps profiline koy; masalara QR kodu bırak.",
        action: { label: "Linklerini al", href: "/dashboard/analiz#kaynaklar" },
      });
    } else {
      const vChange = pev ? percentChange(ev.visits, pev.visits) : null;
      if (vChange !== null && pev!.visits >= 20 && vChange <= -25) {
        f.push({
          id: "visits-down",
          level: "urgent",
          title: `Sayfa ziyaretlerin %${Math.abs(vChange)} düştü`,
          detail: `${pev!.visits} → ${ev.visits} (${input.compareLabel}). Son zamanlarda paylaşım yapmadıysan bir paylaşım hazırla.`,
          action: { label: "Paylaşım hazırla", href: "/dashboard/paylasim" },
        });
      } else if (vChange !== null && pev!.visits >= 20 && vChange >= 25) {
        f.push({
          id: "visits-up",
          level: "good",
          title: `Sayfa ziyaretlerin %${vChange} arttı`,
          detail: `${pev!.visits} → ${ev.visits} (${input.compareLabel}).`,
        });
      }

      if (input.bookingEnabled && ev.visits >= 30) {
        const conversion = Math.round((b.booked / ev.visits) * 1000) / 10;
        if (conversion < 3) {
          f.push({
            id: "low-conversion",
            level: "opportunity",
            title: `Sayfana bakanların sadece %${conversion}'i ${noun} alıyor`,
            detail: `${ev.visits} ziyarette ${b.booked} ${noun}. Fotoğraflar, öne çıkanlar ve fiyatlar karar verdirir; Katalog Koçu'na bak.`,
            action: { label: "Katalog Koçu", href: "/dashboard/catalog" },
          });
        }
      }

      const opened = ev.actions.booking_open ?? 0;
      if (input.bookingEnabled && opened >= 10 && b.booked / opened < 0.3) {
        f.push({
          id: "booking-dropoff",
          level: "opportunity",
          title: `${noun.charAt(0).toUpperCase() + noun.slice(1)} formunu açan ${opened} kişiden çoğu vazgeçmiş`,
          detail: "Uygun saat bulamıyor olabilirler. Çalışma saatlerini ve yoğun saatlerdeki boşluğu kontrol et.",
          action: { label: "Çalışma saatleri", href: "/dashboard/settings" },
        });
      }

      if (ev.visits >= 30 && input.closedWeekdays.length > 0) {
        const byDay = ev.heat.map((hours) => hours.reduce((a, c) => a + c, 0));
        const closedDay = input.closedWeekdays
          .map((d) => ({ d, n: byDay[d] }))
          .sort((a, b2) => b2.n - a.n)[0];
        if (closedDay && closedDay.n / ev.visits >= 0.15) {
          f.push({
            id: "closed-day-demand",
            level: "opportunity",
            title: `${WEEKDAYS[closedDay.d]} kapalısın ama ziyaretlerin %${Math.round((closedDay.n / ev.visits) * 100)}'i o gün`,
            detail: "O gün kısa bir süre açmak ya da önceden randevu almak ek gelir getirebilir.",
            action: { label: "Çalışma saatleri", href: "/dashboard/settings" },
          });
        }
      }

      if (ev.visits >= 20) {
        const fromInstagram = ev.sources.find((s) => s.key === "instagram")?.count ?? 0;
        if (input.profile.instagram && fromInstagram === 0) {
          f.push({
            id: "instagram-unused",
            level: "opportunity",
            title: "Instagram'dan sayfana gelen yok",
            detail: "Instagram hesabın var ama biyografide sayfanın linki yok gibi görünüyor. Etiketli linki biyografine koy.",
            action: { label: "Linki al", href: "/dashboard/analiz#kaynaklar" },
          });
        }
        const top = ev.sources[0];
        if (top && top.count / ev.visits >= 0.4) {
          f.push({
            id: "top-source",
            level: "good",
            title: `Ziyaretçilerin çoğu ${sourceLabel(top.key)} üzerinden geliyor`,
            detail: `${ev.visits} ziyaretin ${top.count}'i. Bu kanalı beslemeye devam et.`,
          });
        }
      }
    }
  }

  // --- Katalog ve profil -------------------------------------------------------
  if (input.catalogHighTasks > 0) {
    f.push({
      id: "catalog",
      level: input.catalogScore <= 4 ? "urgent" : "opportunity",
      title: `Kataloğunda ${input.catalogHighTasks} önemli eksik var (sağlık ${input.catalogScore}/10)`,
      detail: "Fotoğraf, öne çıkan ürün ve kategori düzeni müşterinin karar vermesini doğrudan etkiliyor.",
      action: { label: "Katalog Koçu", href: "/dashboard/catalog" },
    });
  }

  const missing: string[] = [];
  if (!input.profile.logo) missing.push("logo");
  if (!input.profile.address) missing.push("adres/konum");
  if (!input.profile.whatsapp) missing.push("WhatsApp");
  if (!input.profile.about) missing.push("hakkımızda yazısı");
  if (missing.length > 0) {
    f.push({
      id: "profile",
      level: missing.includes("adres/konum") || missing.includes("logo") ? "opportunity" : "good",
      title: `Profilinde eksik: ${missing.join(", ")}`,
      detail: "Eksiksiz bir sayfa güven verir; adres olunca müşteri Yol Tarifi ile tek dokunuşta gelir.",
      action: { label: "Ayarlar", href: "/dashboard/settings" },
    });
  }

  return f.sort((a, c) => ORDER[a.level] - ORDER[c.level]).slice(0, MAX_FINDINGS);
}
