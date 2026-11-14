import type { Business, BusinessType } from "@/lib/types/database";

// Purely cosmetic: picking a category just prefills business_type + the two
// label overrides below. The underlying behavior (duration tracking,
// overlap checks, staff calendars) only ever has two modes — 'barber'
// (appointment-style) and 'cafe' (reservation-style) — this just lets the
// business owner present it under a realistic label for their vertical.
export interface CategoryPreset {
  value: string;
  label: string;
  businessType: BusinessType;
  catalogLabel: string;
  bookingCtaLabel: string;
}

export const CATEGORY_PRESETS: CategoryPreset[] = [
  { value: "kuafor", label: "Kuaför / Berber", businessType: "barber", catalogLabel: "Hizmetler", bookingCtaLabel: "Randevu Al" },
  { value: "spa", label: "Spa / Masaj", businessType: "barber", catalogLabel: "Hizmetler", bookingCtaLabel: "Randevu Al" },
  { value: "dis_klinigi", label: "Diş Kliniği", businessType: "barber", catalogLabel: "Tedaviler", bookingCtaLabel: "Randevu Al" },
  { value: "guzellik", label: "Güzellik Salonu / Nail Art", businessType: "barber", catalogLabel: "Hizmetler", bookingCtaLabel: "Randevu Al" },
  {
    value: "diger_randevu",
    label: "Diğer (Randevulu Hizmet)",
    businessType: "barber",
    catalogLabel: "Hizmetler",
    bookingCtaLabel: "Randevu Al",
  },
  { value: "restoran", label: "Restoran", businessType: "cafe", catalogLabel: "Menü", bookingCtaLabel: "Masa Ayırt" },
  { value: "kafe", label: "Kafe / Pastane", businessType: "cafe", catalogLabel: "Menü", bookingCtaLabel: "Masa Ayırt" },
  {
    value: "diger_rezervasyon",
    label: "Diğer (Rezervasyonlu İşletme)",
    businessType: "cafe",
    catalogLabel: "Ürünler",
    bookingCtaLabel: "Rezervasyon Yap",
  },
];

export function getCatalogLabel(business: Pick<Business, "catalog_label" | "business_type">): string {
  return business.catalog_label || (business.business_type === "barber" ? "Hizmetler" : "Menü");
}

export function getBookingCtaLabel(business: Pick<Business, "booking_cta_label" | "business_type">): string {
  return business.booking_cta_label || (business.business_type === "barber" ? "Randevu Al" : "Masa Ayırt");
}
