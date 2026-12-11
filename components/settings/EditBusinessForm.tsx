"use client";

import { useActionState, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { updateBusiness, type BusinessActionState } from "@/lib/actions/business";
import type { Business, BusinessType, ButtonStyle, FontChoice, SectionConfig } from "@/lib/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { ImageUploadField } from "./ImageUploadField";
import { PublicPagePreview } from "./PublicPagePreview";
import { WorkingHoursEditor } from "./WorkingHoursEditor";
import { getWorkingHours } from "@/lib/working-hours";
import { FONT_OPTIONS } from "@/lib/fonts";
import { BUTTON_STYLE_OPTIONS, SECTION_LABELS, getSectionConfig } from "@/lib/business-presentation";
import { DESIGN_TEMPLATES, type DesignTemplate } from "@/lib/design-templates";
import { cn } from "@/lib/utils";

const initialState: BusinessActionState = { error: null };

export function EditBusinessForm({ business }: { business: Business }) {
  const updateWithId = updateBusiness.bind(null, business.id);
  const [state, formAction, pending] = useActionState(updateWithId, initialState);

  const [name, setName] = useState(business.name);
  const [businessType, setBusinessType] = useState<BusinessType>(business.business_type);
  const [themeColor, setThemeColor] = useState(business.theme_color ?? "");
  const [backgroundColor, setBackgroundColor] = useState(business.background_color ?? "");
  const [aboutText, setAboutText] = useState(business.about_text ?? "");
  const [instagramUrl, setInstagramUrl] = useState(business.instagram_url ?? "");
  const [whatsappNumber, setWhatsappNumber] = useState(business.whatsapp_number ?? "");
  const [address, setAddress] = useState(business.address ?? "");
  const [mapsUrl, setMapsUrl] = useState(business.maps_url ?? "");
  const [logoPreview, setLogoPreview] = useState<string | null>(business.logo_url);
  const [coverPreview, setCoverPreview] = useState<string | null>(business.cover_image_url);
  const [fontFamily, setFontFamily] = useState<FontChoice | "">(business.font_family ?? "");
  const [buttonStyle, setButtonStyle] = useState<ButtonStyle>(business.button_style ?? "rounded");
  const [sections, setSections] = useState<SectionConfig[]>(getSectionConfig(business.section_order));
  const [category, setCategory] = useState(business.category ?? "");
  const [catalogLabel, setCatalogLabel] = useState(business.catalog_label ?? "");
  const [bookingCtaLabel, setBookingCtaLabel] = useState(business.booking_cta_label ?? "");
  const [customerAiEnabled, setCustomerAiEnabled] = useState(business.customer_ai_enabled ?? false);
  const [bookingEnabled, setBookingEnabled] = useState(business.booking_enabled !== false);

  function applyTemplate(template: DesignTemplate) {
    setThemeColor(template.themeColor);
    setBackgroundColor(template.backgroundColor);
    setFontFamily(template.fontFamily);
    setButtonStyle(template.buttonStyle);
  }

  const recommendedTemplates = DESIGN_TEMPLATES.filter((t) => t.businessTypes.includes(businessType));
  const otherTemplates = DESIGN_TEMPLATES.filter((t) => !t.businessTypes.includes(businessType));

  function toggleSectionVisible(id: string) {
    setSections((prev) => prev.map((s) => (s.id === id ? { ...s, visible: !s.visible } : s)));
  }

  function moveSection(index: number, direction: -1 | 1) {
    setSections((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <Card>
        <form action={formAction}>
          <CardContent className="space-y-4 pt-6">
            <div className="space-y-2">
              <Label htmlFor="name">İşletme Adı</Label>
              <Input id="name" name="name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Genel Link</Label>
              <Input value={`app.com/${business.slug}`} disabled />
              <p className="text-xs text-muted-foreground">Sayfanın linki sonradan değiştirilemez.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="business_type">İşletme Tipi</Label>
              <select
                id="business_type"
                name="business_type"
                required
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value as BusinessType)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="cafe">Masa rezervasyonu (kafe, restoran)</option>
                <option value="barber">Randevu (kuaför, güzellik salonu, klinik)</option>
              </select>
              <p className="text-xs text-muted-foreground">
                Randevu mu yoksa masa rezervasyonu mu alacağını belirler.
              </p>
            </div>

            <div className="space-y-1 rounded-md border p-3">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  name="booking_enabled"
                  checked={bookingEnabled}
                  onChange={(e) => setBookingEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-input"
                />
                Online randevu / rezervasyon alıyorum
              </label>
              <p className="text-xs text-muted-foreground">
                Kapatırsan müşteri sayfandaki randevu butonu kalkar, sayfan dijital katalog olarak çalışır. Panelde
                Randevular gizlenir; Analiz ziyaret ve WhatsApp, Yol Tarifi gibi dokunuşlara göre çalışır.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="category">Kategori</Label>
              <Input
                id="category"
                name="category"
                placeholder="Örn: Kafe, Kuaför"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Sayfanda işletme adının altında görünür.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="catalog_label">Katalog Başlığı</Label>
              <Input
                id="catalog_label"
                name="catalog_label"
                placeholder={businessType === "barber" ? "Hizmetler" : "Menü"}
                value={catalogLabel}
                onChange={(e) => setCatalogLabel(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="booking_cta_label">Randevu/Rezervasyon Buton Metni</Label>
              <Input
                id="booking_cta_label"
                name="booking_cta_label"
                placeholder={businessType === "barber" ? "Randevu Al" : "Masa Ayırt"}
                value={bookingCtaLabel}
                onChange={(e) => setBookingCtaLabel(e.target.value)}
              />
            </div>

            <WorkingHoursEditor initial={getWorkingHours(business.working_hours)} />

            <div className="flex items-start justify-between gap-4 rounded-md border p-3">
              <div className="space-y-1">
                <Label htmlFor="customer_ai_enabled">Müşteri AI Önerisi</Label>
                <p className="text-xs text-muted-foreground">
                  Müşterilerin sayfanda yapay zekâdan öneri isteyebilir. Pro plana özeldir.
                </p>
              </div>
              <Switch id="customer_ai_enabled" checked={customerAiEnabled} onCheckedChange={setCustomerAiEnabled} />
              <input type="hidden" name="customer_ai_enabled" value={customerAiEnabled ? "on" : "off"} />
            </div>

            <ImageUploadField
              label="Logo"
              fieldName="logo_file"
              initialUrl={business.logo_url}
              aspect={1}
              cropShape="round"
              maxSide={512}
              previewClassName="h-20 w-20 rounded-full object-cover"
              onPreviewChange={setLogoPreview}
            />

            <ImageUploadField
              label="Kapak Görseli"
              fieldName="cover_image_file"
              initialUrl={business.cover_image_url}
              aspect={3}
              maxSide={1800}
              previewClassName="h-24 w-full rounded-md object-cover"
              onPreviewChange={setCoverPreview}
            />

            <div className="space-y-3">
              <div>
                <Label>Şablonlar</Label>
                <p className="text-xs text-muted-foreground">
                  Birine tıklarsan renk, yazı tipi ve buton şekli birlikte ayarlanır. Sonra tek tek de değiştirebilirsin.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Sana Önerilen</p>
                <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(130px,1fr))]">
                  {recommendedTemplates.map((template) => (
                    <button
                      key={template.id}
                      type="button"
                      onClick={() => applyTemplate(template)}
                      className="flex min-w-0 items-center gap-2 rounded-md border px-3 py-2 text-left text-xs hover:bg-accent"
                    >
                      <span className="flex shrink-0 -space-x-1.5">
                        <span
                          className="h-4 w-4 rounded-full border border-background"
                          style={{ backgroundColor: template.themeColor }}
                          aria-hidden
                        />
                        <span
                          className="h-4 w-4 rounded-full border border-background"
                          style={{ backgroundColor: template.backgroundColor }}
                          aria-hidden
                        />
                      </span>
                      <span className="min-w-0 flex-1 break-words leading-tight">{template.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Diğer Şablonlar</p>
                <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(130px,1fr))]">
                  {otherTemplates.map((template) => (
                    <button
                      key={template.id}
                      type="button"
                      onClick={() => applyTemplate(template)}
                      className="flex min-w-0 items-center gap-2 rounded-md border px-3 py-2 text-left text-xs hover:bg-accent"
                    >
                      <span className="flex shrink-0 -space-x-1.5">
                        <span
                          className="h-4 w-4 rounded-full border border-background"
                          style={{ backgroundColor: template.themeColor }}
                          aria-hidden
                        />
                        <span
                          className="h-4 w-4 rounded-full border border-background"
                          style={{ backgroundColor: template.backgroundColor }}
                          aria-hidden
                        />
                      </span>
                      <span className="min-w-0 flex-1 break-words leading-tight">{template.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="theme_color">Tema Rengi</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(themeColor) ? themeColor : "#18181b"}
                  onChange={(e) => setThemeColor(e.target.value)}
                  className="h-10 w-12 cursor-pointer rounded-md border border-input bg-background"
                  aria-label="Tema rengi seç"
                />
                <Input
                  id="theme_color"
                  name="theme_color"
                  placeholder="#3b82f6"
                  value={themeColor}
                  onChange={(e) => setThemeColor(e.target.value)}
                />
              </div>
              <p className="text-xs text-muted-foreground">Butonların ve vurguların rengi. Soldaki kutudan seçebilirsin.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="background_color">Arka Plan Rengi</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(backgroundColor) ? backgroundColor : "#ffffff"}
                  onChange={(e) => setBackgroundColor(e.target.value)}
                  className="h-10 w-12 cursor-pointer rounded-md border border-input bg-background"
                  aria-label="Arka plan rengi seç"
                />
                <Input
                  id="background_color"
                  name="background_color"
                  placeholder="#f5f5f4"
                  value={backgroundColor}
                  onChange={(e) => setBackgroundColor(e.target.value)}
                />
              </div>
              <p className="text-xs text-muted-foreground">Müşteri sayfanın arka plan rengi. Boş bırakabilirsin.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="font_family">Yazı Tipi</Label>
              <select
                id="font_family"
                name="font_family"
                value={fontFamily}
                onChange={(e) => setFontFamily(e.target.value as FontChoice)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Varsayılan</option>
                {FONT_OPTIONS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label>Buton Şekli</Label>
              <div className="flex gap-2">
                {BUTTON_STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setButtonStyle(opt.value)}
                    className={cn(
                      "px-3 py-1.5 text-xs border",
                      opt.radiusClass,
                      buttonStyle === opt.value ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <input type="hidden" name="button_style" value={buttonStyle} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="about_text">Hakkımızda</Label>
              <Textarea
                id="about_text"
                name="about_text"
                rows={3}
                placeholder="İşletmeni birkaç cümleyle anlat"
                value={aboutText}
                onChange={(e) => setAboutText(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="instagram_url">Instagram Linki</Label>
              <Input
                id="instagram_url"
                name="instagram_url"
                placeholder="https://instagram.com/kullaniciadi"
                value={instagramUrl}
                onChange={(e) => setInstagramUrl(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="whatsapp_number">WhatsApp Numarası</Label>
              <Input
                id="whatsapp_number"
                name="whatsapp_number"
                placeholder="905551234567"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Başında 90 olacak şekilde, boşluksuz yaz.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Adres</Label>
              <Textarea
                id="address"
                name="address"
                rows={2}
                placeholder="Mahalle, cadde, no, ilçe / il"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="maps_url">Google Maps Linki</Label>
              <Input
                id="maps_url"
                name="maps_url"
                inputMode="url"
                placeholder="https://maps.app.goo.gl/..."
                value={mapsUrl}
                onChange={(e) => setMapsUrl(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Google Maps&apos;te işletmeni aç, Paylaş &gt; Bağlantıyı kopyala de ve buraya yapıştır. Müşterinin
                &quot;Yol Tarifi&quot; butonu tam bu noktaya götürür. Link yoksa adres kullanılır.
              </p>
            </div>

            <div className="space-y-2">
              <Label>Bölüm Sırası ve Görünürlüğü</Label>
              <div className="space-y-1">
                {sections.map((section, index) => (
                  <div key={section.id} className="flex items-center justify-between rounded-md border px-3 py-2">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={section.visible}
                        onChange={() => toggleSectionVisible(section.id)}
                      />
                      {SECTION_LABELS[section.id]}
                    </label>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => moveSection(index, -1)}
                        disabled={index === 0}
                        className="rounded p-1 hover:bg-accent disabled:opacity-30"
                        aria-label="Yukarı taşı"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(index, 1)}
                        disabled={index === sections.length - 1}
                        className="rounded p-1 hover:bg-accent disabled:opacity-30"
                        aria-label="Aşağı taşı"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <input type="hidden" name="section_order" value={JSON.stringify(sections)} />
            </div>

            {state.error && <p className="text-sm text-destructive">{state.error}</p>}
          </CardContent>
          <CardFooter>
            <Button type="submit" disabled={pending}>
              {pending ? "Kaydediliyor..." : "Kaydet"}
            </Button>
          </CardFooter>
        </form>
      </Card>

      <div className="lg:sticky lg:top-6 lg:self-start">
        <p className="mb-2 text-xs font-medium text-muted-foreground">Önizleme</p>
        <PublicPagePreview
          name={name}
          businessType={businessType}
          customerAiEnabled={customerAiEnabled}
          logoUrl={logoPreview}
          coverUrl={coverPreview}
          themeColor={themeColor || null}
          backgroundColor={backgroundColor || null}
          aboutText={aboutText}
          instagramUrl={instagramUrl}
          whatsappNumber={whatsappNumber}
          address={address}
          hasDirections={Boolean(address.trim() || mapsUrl.trim())}
          fontFamily={fontFamily || null}
          buttonStyle={buttonStyle}
          sections={sections}
          catalogLabel={catalogLabel || null}
          bookingCtaLabel={bookingCtaLabel || null}
        />
      </div>
    </div>
  );
}
