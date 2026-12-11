"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { uploadImage, deleteBusinessMedia } from "@/lib/storage";
import { CATEGORY_PRESETS } from "@/lib/business-categories";
import { validateWorkingHours, type WorkingHours } from "@/lib/working-hours";
import { isShortMapsLink, normalizeMapsUrl } from "@/lib/maps";
import type { BusinessType, BusinessUpdate, ButtonStyle, FontChoice, SectionConfig } from "@/lib/types/database";

const VALID_FONTS: FontChoice[] = ["inter", "playfair", "caveat", "poppins"];
const VALID_BUTTON_STYLES: ButtonStyle[] = ["rounded", "pill", "square"];

function parseFontChoice(value: FormDataEntryValue | null): FontChoice | null {
  return VALID_FONTS.includes(value as FontChoice) ? (value as FontChoice) : null;
}

function parseButtonStyle(value: FormDataEntryValue | null): ButtonStyle | null {
  return VALID_BUTTON_STYLES.includes(value as ButtonStyle) ? (value as ButtonStyle) : null;
}

function parseSectionOrder(value: FormDataEntryValue | null): SectionConfig[] | null {
  if (typeof value !== "string" || !value) return null;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

// Share links (maps.app.goo.gl/…) only reveal the place's coordinates after
// a redirect, so it is followed once here and the full link is stored.
// If Google is slow or answers oddly, the short link is kept as is.
async function resolveMapsUrl(url: string): Promise<string> {
  if (!isShortMapsLink(url)) return url;
  try {
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(4000) });
    const location = res.headers.get("location");
    const resolved = location ? normalizeMapsUrl(new URL(location, url).toString()) : null;
    return resolved ?? url;
  } catch {
    return url;
  }
}

function uploadBusinessImage(businessId: string, kind: "logo" | "cover", file: File) {
  return uploadImage(`${businessId}/${kind}`, file);
}

export interface BusinessActionState {
  error: string | null;
}

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

function parseBusinessType(value: FormDataEntryValue | null): BusinessType | null {
  return value === "cafe" || value === "barber" ? value : null;
}

export async function createBusiness(
  _prevState: BusinessActionState,
  formData: FormData
): Promise<BusinessActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const name = (formData.get("name") as string)?.trim();
  const rawSlug = (formData.get("slug") as string)?.trim();
  const slug = slugify(rawSlug || name);

  if (!name || !slug) {
    return { error: "İşletme adı gerekli." };
  }

  const preset = CATEGORY_PRESETS.find((p) => p.value === formData.get("category"));
  if (!preset) {
    return { error: "Geçerli bir kategori seçin." };
  }

  const { error } = await supabase.from("businesses").insert({
    owner_id: user.id,
    name,
    slug,
    business_type: preset.businessType,
    category: preset.label,
    catalog_label: preset.catalogLabel,
    booking_cta_label: preset.bookingCtaLabel,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "Bu link (slug) zaten kullanılıyor, farklı bir tane deneyin." };
    }
    return { error: error.message };
  }

  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/planlarim");
}

function trimmedOrNull(value: FormDataEntryValue | null): string | null {
  const trimmed = (value as string)?.trim();
  return trimmed ? trimmed : null;
}

function parseThemeColor(value: FormDataEntryValue | null): string | null {
  const trimmed = (value as string)?.trim();
  if (!trimmed) return null;
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : null;
}

export async function updateBusiness(
  businessId: string,
  _prevState: BusinessActionState,
  formData: FormData
): Promise<BusinessActionState> {
  const name = (formData.get("name") as string)?.trim();
  const businessType = parseBusinessType(formData.get("business_type"));

  if (!name) {
    return { error: "İşletme adı gerekli." };
  }
  if (!businessType) {
    return { error: "Geçerli bir işletme tipi seçin." };
  }

  const themeColorRaw = (formData.get("theme_color") as string)?.trim();
  if (themeColorRaw && !parseThemeColor(formData.get("theme_color"))) {
    return { error: "Tema rengi #RRGGBB formatında olmalı (örn. #3b82f6)." };
  }
  const backgroundColorRaw = (formData.get("background_color") as string)?.trim();
  if (backgroundColorRaw && !parseThemeColor(formData.get("background_color"))) {
    return { error: "Arka plan rengi #RRGGBB formatında olmalı (örn. #f5f5f4)." };
  }

  const mapsUrlRaw = (formData.get("maps_url") as string | null)?.trim();
  const mapsUrl = normalizeMapsUrl(mapsUrlRaw);
  if (mapsUrlRaw && !mapsUrl) {
    return { error: "Google Maps linki tanınmadı. Google Maps'te işletmeni açıp Paylaş > Bağlantıyı kopyala ile aldığın linki yapıştır." };
  }

  let workingHours: WorkingHours | null = null;
  try {
    workingHours = validateWorkingHours(JSON.parse(String(formData.get("working_hours") ?? "")));
  } catch {
    workingHours = null;
  }
  if (!workingHours) {
    return { error: "Çalışma saatlerinde her açık gün için kapanış, açılıştan sonra olmalı." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // uploadBusinessImage uses the service-role client, which bypasses RLS,
  // so ownership has to be checked here instead of relying on the DB.
  const { data: owned } = await supabase
    .from("businesses")
    .select("owner_id, plan")
    .eq("id", businessId)
    .maybeSingle();
  if (!owned || owned.owner_id !== user.id) {
    return { error: "Bu işletmeyi düzenleme yetkiniz yok." };
  }

  const customerAiEnabled = formData.get("customer_ai_enabled") === "on";
  if (customerAiEnabled && owned.plan !== "pro") {
    redirect("/dashboard/planlarim");
  }

  const update: BusinessUpdate = {
    customer_ai_enabled: customerAiEnabled,
    booking_enabled: formData.get("booking_enabled") === "on",
    name,
    business_type: businessType,
    theme_color: parseThemeColor(formData.get("theme_color")),
    background_color: parseThemeColor(formData.get("background_color")),
    about_text: trimmedOrNull(formData.get("about_text")),
    instagram_url: trimmedOrNull(formData.get("instagram_url")),
    whatsapp_number: trimmedOrNull(formData.get("whatsapp_number")),
    address: trimmedOrNull(formData.get("address")),
    maps_url: mapsUrl ? await resolveMapsUrl(mapsUrl) : null,
    font_family: parseFontChoice(formData.get("font_family")),
    button_style: parseButtonStyle(formData.get("button_style")),
    section_order: parseSectionOrder(formData.get("section_order")),
    category: trimmedOrNull(formData.get("category")),
    catalog_label: trimmedOrNull(formData.get("catalog_label")),
    booking_cta_label: trimmedOrNull(formData.get("booking_cta_label")),
    working_hours: workingHours,
  };

  const logoFile = formData.get("logo_file");
  if (logoFile instanceof File && logoFile.size > 0) {
    const { url, error: uploadError } = await uploadBusinessImage(businessId, "logo", logoFile);
    if (uploadError) return { error: uploadError };
    update.logo_url = url;
  }

  const coverFile = formData.get("cover_image_file");
  if (coverFile instanceof File && coverFile.size > 0) {
    const { url, error: uploadError } = await uploadBusinessImage(businessId, "cover", coverFile);
    if (uploadError) return { error: uploadError };
    update.cover_image_url = url;
  }

  const { error } = await supabase.from("businesses").update(update).eq("id", businessId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard", "layout");
  return { error: null };
}

export async function deleteBusiness(
  businessId: string,
  _prevState: BusinessActionState,
  formData: FormData
): Promise<BusinessActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: owned } = await supabase
    .from("businesses")
    .select("owner_id, slug")
    .eq("id", businessId)
    .maybeSingle();
  if (!owned || owned.owner_id !== user.id) {
    return { error: "Bu işletmeyi silme yetkiniz yok." };
  }

  const confirmSlug = (formData.get("confirm_slug") as string)?.trim();
  if (confirmSlug !== owned.slug) {
    return { error: `Silmek için işletme linkini ("${owned.slug}") tam olarak yazmalısın.` };
  }

  await deleteBusinessMedia(businessId);

  const { error } = await supabase.from("businesses").delete().eq("id", businessId);
  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/kilavuz");
}
