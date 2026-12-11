"use client";

import { useEffect, useRef, useState } from "react";
import { Download, ImagePlus, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  BADGE_PRESETS,
  ctaText,
  FILTER_LABELS,
  FILTER_PRESETS,
  FONT_STYLES,
  IMAGE_SIZES,
  MAX_MENU_ITEMS,
  NO_FILTERS,
  TEMPLATES,
  TEXT_POSITIONS,
  TEXT_SIZES,
  type CtaKey,
  type FontStyle,
  type ImageFormat,
  type PhotoFilters,
  type TemplateKey,
  type TextPosition,
  type TextSize,
} from "@/lib/social/post-image";
import { drawPostImage, preparePhoto, type DrawItem } from "./post-image-draw";
import { CANVAS_BODY_FONT, CANVAS_HEADLINE_FONTS, loadCanvasFonts } from "./post-image-fonts";

export type ImageMakerItem = {
  id: string;
  name: string;
  imageUrl: string | null;
  price: number | null;
  salePrice: number | null;
  featured?: boolean;
};

export type ImageMakerBrand = {
  name: string;
  logoUrl: string | null;
  themeColor: string | null;
  slug: string;
  /** "@kullanici" or null. */
  instagram: string | null;
  hasWhatsapp: boolean;
  bookingEnabled: boolean;
  isBarber: boolean;
};

// Images are fetched into blob URLs: a blob is same-origin, so drawing it never
// taints the canvas, even if the browser cached the photo without CORS headers.
const imageCache = new Map<string, Promise<HTMLImageElement | null>>();
function loadImage(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  let pending = imageCache.get(url);
  if (!pending) {
    const isLocal = url.startsWith("blob:");
    pending = (isLocal ? Promise.resolve(url) : fetch(url, { mode: "cors" })
      .then((res) => (res.ok ? res.blob() : Promise.reject(new Error(String(res.status)))))
      .then((blob) => URL.createObjectURL(blob)))
      .then(
        (src) =>
          new Promise<HTMLImageElement | null>((resolve) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = src;
          })
      )
      .catch(() => null);
    imageCache.set(url, pending);
  }
  return pending;
}

// Filtering a photo walks every pixel, so results are kept per photo and setting.
const filteredCache = new WeakMap<HTMLImageElement, Map<string, HTMLCanvasElement>>();
function filtered(img: HTMLImageElement | null, f: PhotoFilters, maxSide: number): CanvasImageSource | null {
  if (!img) return null;
  const key = `${f.brightness}|${f.warmth}|${f.saturation}|${maxSide}`;
  let byKey = filteredCache.get(img);
  if (!byKey) filteredCache.set(img, (byKey = new Map()));
  let c = byKey.get(key);
  if (!c) byKey.set(key, (c = preparePhoto(img, f, maxSide)));
  return c;
}

function ChipGroup<K extends string>({
  label,
  options,
  value,
  onChange,
  size = "md",
}: {
  label: string;
  options: Record<K, string> | [K, string][];
  value: K;
  onChange: (key: K) => void;
  size?: "sm" | "md";
}) {
  const entries = Array.isArray(options) ? options : (Object.entries(options) as [K, string][]);
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {entries.map(([key, text]) => (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            aria-pressed={value === key}
            className={cn(
              "rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm",
              value === key ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent"
            )}
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const inputClass =
  "w-full rounded-lg border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function PostImageMaker({
  brand,
  items,
  defaultItemId,
  defaultFormat,
  headlines,
}: {
  brand: ImageMakerBrand;
  items: ImageMakerItem[];
  defaultItemId?: string;
  defaultFormat: ImageFormat;
  /** Ready-made headlines (e.g. the variants' Story texts) offered as chips. */
  headlines: string[];
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const defaultItem = items.find((i) => i.id === defaultItemId);

  const [mode, setMode] = useState<"single" | "menu">("single");
  const [format, setFormat] = useState<ImageFormat>(defaultFormat);
  const [template, setTemplate] = useState<TemplateKey>("classic");
  const [itemId, setItemId] = useState(defaultItemId ?? "");
  const [ownPhoto, setOwnPhoto] = useState<string | null>(null);
  const [menuIds, setMenuIds] = useState<string[]>(() => {
    const featured = items.filter((i) => i.featured).map((i) => i.id);
    return (featured.length >= 2 ? featured : items.map((i) => i.id)).slice(0, 4);
  });
  const [headline, setHeadline] = useState(headlines[0] ?? "");
  const [fontStyle, setFontStyle] = useState<FontStyle>("modern");
  const [textSize, setTextSize] = useState<TextSize>("m");
  const [position, setPosition] = useState<TextPosition>("bottom");
  const [badgeKind, setBadgeKind] = useState<string>(() =>
    defaultItem && defaultItem.salePrice !== null && defaultItem.price !== null && defaultItem.salePrice < defaultItem.price
      ? "FIRSAT"
      : "none"
  );
  const [badgeCustom, setBadgeCustom] = useState("");
  const [dateLine, setDateLine] = useState("");
  const [ctaKey, setCtaKey] = useState<CtaKey>("link");
  const [ctaCustom, setCtaCustom] = useState("");
  const [showPrice, setShowPrice] = useState(true);
  const [filters, setFilters] = useState<PhotoFilters>(NO_FILTERS);
  const [ready, setReady] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  const item = items.find((i) => i.id === itemId);
  const badge = badgeKind === "none" ? "" : badgeKind === "custom" ? badgeCustom : badgeKind;
  const cta = ctaText(ctaKey, {
    bookingEnabled: brand.bookingEnabled,
    isBarber: brand.isBarber,
    instagram: brand.instagram,
    custom: ctaCustom,
  });
  const menuItems = menuIds.map((id) => items.find((i) => i.id === id)).filter((i): i is ImageMakerItem => !!i);
  const hasPhoto = mode === "single" ? Boolean(ownPhoto || item?.imageUrl) : menuItems.some((i) => i.imageUrl);

  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && "canShare" in navigator);
  }, []);

  useEffect(() => () => {
    if (ownPhoto) URL.revokeObjectURL(ownPhoto);
  }, [ownPhoto]);

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    (async () => {
      await loadCanvasFonts(fontStyle);
      const logo = await loadImage(brand.logoUrl);
      let photo: CanvasImageSource | null = null;
      let drawItem: DrawItem | null = null;
      let drawMenu: DrawItem[] = [];
      let failed = false;

      if (mode === "single") {
        const src = ownPhoto ?? item?.imageUrl ?? null;
        const img = await loadImage(src);
        failed = Boolean(src) && !img;
        photo = filtered(img, filters, 1920);
        drawItem = item ? { name: item.name, price: item.price, salePrice: item.salePrice, photo } : null;
      } else {
        const imgs = await Promise.all(menuItems.map((i) => loadImage(i.imageUrl)));
        drawMenu = menuItems.map((i, idx) => ({
          name: i.name,
          price: i.price,
          salePrice: i.salePrice,
          photo: filtered(imgs[idx], filters, 400),
        }));
      }
      if (cancelled || !canvasRef.current) return;
      setPhotoFailed(failed);
      const head = CANVAS_HEADLINE_FONTS[fontStyle];
      drawPostImage(canvasRef.current, {
        format,
        mode,
        template,
        brand: { name: brand.name, themeColor: brand.themeColor, slug: brand.slug },
        logo,
        origin: window.location.origin,
        headline,
        textPosition: position,
        textSize,
        badge,
        dateLine,
        cta,
        item: drawItem,
        photo,
        showPrice,
        menuItems: drawMenu,
        fonts: { body: CANVAS_BODY_FONT, headline: head.family, headlineWeight: head.weight },
      });
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
    // menuItems is derived from menuIds and items.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, format, template, item, ownPhoto, menuIds, items, headline, fontStyle, textSize, position, badge, dateLine, cta, showPrice, filters, brand]);

  function pickOwnPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    setOwnPhoto(URL.createObjectURL(file));
  }

  function toggleMenuItem(id: string) {
    setMenuIds((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : ids.length >= MAX_MENU_ITEMS ? ids : [...ids, id]
    );
  }

  function toBlob(): Promise<Blob | null> {
    return new Promise((resolve) => canvasRef.current?.toBlob(resolve, "image/png") ?? resolve(null));
  }
  const fileName = `${brand.slug}-${mode === "menu" ? "menu" : format === "story" ? "story" : "gonderi"}.png`;

  async function download() {
    const blob = await toBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function share() {
    const blob = await toBlob();
    if (!blob) return;
    const file = new File([blob], fileName, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => undefined);
    } else {
      await download();
    }
  }

  const templateOptions: [TemplateKey, string][] =
    mode === "menu"
      ? [
          ["classic", "Renkli"],
          ["minimal", "Sade"],
        ]
      : (Object.keys(TEMPLATES) as TemplateKey[]).map((k) => [k, TEMPLATES[k].label]);

  const ctaOptions: [CtaKey, string][] = [
    ["none", "Yok"],
    ["link", "Linke dokun"],
    ...(brand.hasWhatsapp ? ([["whatsapp", "WhatsApp"]] as [CtaKey, string][]) : []),
    ...(brand.instagram ? ([["instagram", "Instagram"]] as [CtaKey, string][]) : []),
    ["custom", "Kendim yazayım"],
  ];

  const { width, height } = IMAGE_SIZES[format];

  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_auto]">
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <ChipGroup
            label="Ne hazırlayalım?"
            options={[
              ["single", "Tek ürün / fotoğraf"],
              ["menu", "Menü panosu"],
            ]}
            value={mode}
            onChange={(m) => {
              setMode(m);
              if (m === "menu" && template !== "minimal") setTemplate("classic");
              if (m === "menu" && !headline) setHeadline("Menümüz");
            }}
          />
          <ChipGroup
            label="Boyut"
            options={[
              ["story", "Story 9:16"],
              ["post", "Gönderi 1:1"],
            ]}
            value={format}
            onChange={setFormat}
          />
        </div>

        <div className="space-y-1.5">
          <ChipGroup label="Tasarım" options={templateOptions} value={template} onChange={setTemplate} />
          {mode === "single" && <p className="text-xs text-muted-foreground">{TEMPLATES[template].hint}</p>}
        </div>

        {mode === "single" ? (
          <div className="space-y-2">
            <label htmlFor="image-item" className="text-sm font-medium">
              Ürün
            </label>
            <select
              id="image-item"
              value={itemId}
              onChange={(e) => {
                setItemId(e.target.value);
                setPhotoFailed(false);
              }}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Ürünsüz (duyuru, teşekkür)</option>
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                  {i.imageUrl ? "" : " (fotoğrafsız)"}
                </option>
              ))}
            </select>
            <div className="flex flex-wrap items-center gap-2">
              <input ref={uploadRef} type="file" accept="image/*" className="hidden" onChange={pickOwnPhoto} />
              <Button type="button" size="sm" variant="outline" onClick={() => uploadRef.current?.click()}>
                <ImagePlus className="mr-1.5 h-4 w-4" />
                {ownPhoto ? "Başka fotoğraf seç" : "Kendi fotoğrafımı kullan"}
              </Button>
              {ownPhoto && (
                <Button type="button" size="sm" variant="ghost" onClick={() => setOwnPhoto(null)}>
                  <X className="mr-1 h-4 w-4" />
                  Ürün fotoğrafına dön
                </Button>
              )}
              {item && item.price !== null && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={showPrice}
                    onChange={(e) => setShowPrice(e.target.checked)}
                    className="h-4 w-4 rounded border-input"
                  />
                  Fiyatı göster
                </label>
              )}
            </div>
            {ownPhoto && (
              <p className="text-xs text-muted-foreground">
                Fotoğrafın sadece bu görsel için kullanılıyor, hiçbir yere yüklenmiyor.
              </p>
            )}
            {photoFailed && (
              <p className="text-xs text-destructive">Fotoğraf yüklenemedi, görsel fotoğrafsız hazırlandı.</p>
            )}
          </div>
        ) : (
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">
              Ürünler{" "}
              <span className="font-normal text-muted-foreground">
                ({menuIds.length}/{MAX_MENU_ITEMS}, seçtiğin sırayla dizilir)
              </span>
            </legend>
            <div className="grid max-h-56 gap-1 overflow-y-auto rounded-lg border p-2 sm:grid-cols-2">
              {items.map((i) => {
                const checked = menuIds.includes(i.id);
                const order = menuIds.indexOf(i.id) + 1;
                return (
                  <label
                    key={i.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent",
                      !checked && menuIds.length >= MAX_MENU_ITEMS && "cursor-not-allowed opacity-50"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!checked && menuIds.length >= MAX_MENU_ITEMS}
                      onChange={() => toggleMenuItem(i.id)}
                      className="h-4 w-4 rounded border-input"
                    />
                    <span className="truncate">{i.name}</span>
                    {checked && <span className="ml-auto text-xs text-muted-foreground">{order}.</span>}
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        <div className="space-y-3 rounded-lg border p-3">
          <p className="text-sm font-semibold">Yazı</p>
          {headlines.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {headlines.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHeadline(h)}
                  aria-pressed={headline === h}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs transition-colors",
                    headline === h ? "border-primary bg-primary/10 text-foreground" : "bg-card hover:bg-accent"
                  )}
                >
                  {h}
                </button>
              ))}
            </div>
          )}
          <input
            aria-label="Görseldeki başlık"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            maxLength={70}
            placeholder={mode === "menu" ? "Örn: Kahvelerimiz" : "Örn: Bu hafta Fanta 90 ₺"}
            className={inputClass}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <ChipGroup label="Stil" options={FONT_STYLES} value={fontStyle} onChange={setFontStyle} size="sm" />
            <ChipGroup
              label="Boyut"
              options={(Object.keys(TEXT_SIZES) as TextSize[]).map((k) => [k, TEXT_SIZES[k].label])}
              value={textSize}
              onChange={setTextSize}
              size="sm"
            />
            {mode === "single" && template !== "pricetag" && (
              <ChipGroup label="Konum" options={TEXT_POSITIONS} value={position} onChange={setPosition} size="sm" />
            )}
          </div>
        </div>

        <div className="space-y-3 rounded-lg border p-3">
          <p className="text-sm font-semibold">Rozet, tarih ve alt satır</p>
          <ChipGroup
            label="Rozet"
            options={[["none", "Yok"], ...BADGE_PRESETS.map((b) => [b, b] as [string, string]), ["custom", "Kendim yazayım"]]}
            value={badgeKind}
            onChange={setBadgeKind}
            size="sm"
          />
          {badgeKind === "custom" && (
            <input
              aria-label="Rozet yazısı"
              value={badgeCustom}
              onChange={(e) => setBadgeCustom(e.target.value)}
              maxLength={24}
              placeholder="Örn: 2 AL 1 ÖDE"
              className={inputClass}
            />
          )}
          <div className="space-y-1.5">
            <label htmlFor="image-date" className="text-sm font-medium">
              Tarih / saat <span className="font-normal text-muted-foreground">(isteğe bağlı)</span>
            </label>
            <input
              id="image-date"
              value={dateLine}
              onChange={(e) => setDateLine(e.target.value)}
              maxLength={40}
              placeholder="Örn: Cuma 14:00-17:00"
              className={inputClass}
            />
          </div>
          <ChipGroup label="Alt satır" options={ctaOptions} value={ctaKey} onChange={setCtaKey} size="sm" />
          {ctaKey === "custom" && (
            <input
              aria-label="Alt satır yazısı"
              value={ctaCustom}
              onChange={(e) => setCtaCustom(e.target.value)}
              maxLength={50}
              placeholder="Örn: Paket servis için arayın"
              className={inputClass}
            />
          )}
        </div>

        {hasPhoto && (
          <div className="space-y-3 rounded-lg border p-3">
            <p className="text-sm font-semibold">Fotoğraf ayarı</p>
            <div className="flex flex-wrap gap-1.5">
              {FILTER_PRESETS.map((p) => {
                const active = JSON.stringify(p.filters) === JSON.stringify(filters);
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setFilters(p.filters)}
                    aria-pressed={active}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs transition-colors",
                      active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent"
                    )}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            {(Object.keys(FILTER_LABELS) as (keyof PhotoFilters)[]).map((key) => (
              <label key={key} className="grid grid-cols-[5rem_1fr_2.5rem] items-center gap-2 text-sm">
                {FILTER_LABELS[key]}
                <input
                  type="range"
                  min={-50}
                  max={50}
                  step={5}
                  value={filters[key]}
                  onChange={(e) => setFilters((f) => ({ ...f, [key]: Number(e.target.value) }))}
                  className="accent-primary"
                />
                <span className="text-right text-xs tabular-nums text-muted-foreground">{filters[key]}</span>
              </label>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={download} disabled={!ready}>
            <Download className="mr-1.5 h-4 w-4" />
            Görseli indir
          </Button>
          {canShare && (
            <Button size="sm" variant="outline" onClick={share} disabled={!ready}>
              <Share2 className="mr-1.5 h-4 w-4" />
              Telefondan paylaş
            </Button>
          )}
        </div>
      </div>

      <div className="order-first flex items-start justify-center md:order-last md:sticky md:top-4 md:self-start">
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          role="img"
          aria-label="Paylaşım görseli önizlemesi"
          className={cn(
            "h-auto rounded-xl border shadow-sm transition-opacity",
            format === "story" ? "w-[200px] md:w-[240px]" : "w-[260px] md:w-[300px]",
            ready ? "opacity-100" : "opacity-60"
          )}
        />
      </div>
    </div>
  );
}
