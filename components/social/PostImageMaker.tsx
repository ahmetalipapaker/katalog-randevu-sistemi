"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, formatPrice } from "@/lib/utils";
import { coverRect, displayUrl, IMAGE_SIZES, shade, wrapText, type ImageFormat } from "@/lib/social/post-image";

export type ImageMakerItem = {
  id: string;
  name: string;
  imageUrl: string | null;
  price: number | null;
  salePrice: number | null;
};

export type ImageMakerBrand = {
  name: string;
  logoUrl: string | null;
  themeColor: string | null;
  slug: string;
};

// Images are fetched into blob URLs: a blob is same-origin, so drawing it never
// taints the canvas, even if the browser cached the photo without CORS headers.
const imageCache = new Map<string, Promise<HTMLImageElement | null>>();
function loadImage(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  let pending = imageCache.get(url);
  if (!pending) {
    pending = fetch(url, { mode: "cors" })
      .then((res) => (res.ok ? res.blob() : Promise.reject(new Error(String(res.status)))))
      .then(
        (blob) =>
          new Promise<HTMLImageElement | null>((resolve) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = URL.createObjectURL(blob);
          })
      )
      .catch(() => null);
    imageCache.set(url, pending);
  }
  return pending;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

type DrawInput = {
  format: ImageFormat;
  brand: ImageMakerBrand;
  origin: string;
  headline: string;
  item: ImageMakerItem | undefined;
  showPrice: boolean;
  photo: HTMLImageElement | null;
  logo: HTMLImageElement | null;
  font: string;
};

function draw(canvas: HTMLCanvasElement, d: DrawInput) {
  const { width: W, height: H } = IMAGE_SIZES[d.format];
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const story = d.format === "story";
  const pad = 72;
  const font = (weight: number, px: number) => `${weight} ${px}px ${d.font}`;

  // Background: the brand color, darkening toward the bottom.
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, shade(d.brand.themeColor, 0.05));
  bg.addColorStop(1, shade(d.brand.themeColor, -0.6));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  if (d.photo) {
    const { sx, sy, sw, sh } = coverRect(d.photo.naturalWidth, d.photo.naturalHeight, W, H);
    ctx.drawImage(d.photo, sx, sy, sw, sh, 0, 0, W, H);
    const fade = ctx.createLinearGradient(0, H * 0.3, 0, H);
    fade.addColorStop(0, "rgba(0,0,0,0)");
    fade.addColorStop(0.55, "rgba(0,0,0,0.55)");
    fade.addColorStop(1, "rgba(0,0,0,0.85)");
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, W, H);
    const top = ctx.createLinearGradient(0, 0, 0, story ? 420 : 260);
    top.addColorStop(0, "rgba(0,0,0,0.45)");
    top.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, W, story ? 420 : 260);
  } else {
    // Soft circles so a photo-less image isn't a flat block of color.
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    for (const [x, y, r] of [
      [W * 0.9, H * 0.12, W * 0.42],
      [W * 0.05, H * 0.55, W * 0.3],
      [W * 0.75, H * 0.8, W * 0.22],
    ]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Brand bar. Stories keep clear of Instagram's profile row at the top.
  const barY = story ? 170 : pad;
  const logoSize = 104;
  ctx.save();
  ctx.beginPath();
  ctx.arc(pad + logoSize / 2, barY + logoSize / 2, logoSize / 2 + 5, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(pad + logoSize / 2, barY + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
  ctx.clip();
  if (d.logo) {
    const { sx, sy, sw, sh } = coverRect(d.logo.naturalWidth, d.logo.naturalHeight, logoSize, logoSize);
    ctx.drawImage(d.logo, sx, sy, sw, sh, pad, barY, logoSize, logoSize);
  } else {
    ctx.fillStyle = shade(d.brand.themeColor, -0.1);
    ctx.fillRect(pad, barY, logoSize, logoSize);
    ctx.fillStyle = "#fff";
    ctx.font = font(700, 52);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(d.brand.name.trim().charAt(0).toLocaleUpperCase("tr-TR"), pad + logoSize / 2, barY + logoSize / 2 + 2);
  }
  ctx.restore();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = font(700, 44);
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 12;
  const nameLines = wrapText((s) => ctx.measureText(s).width, d.brand.name, W - pad * 2 - logoSize - 28, 1);
  ctx.fillText(nameLines[0] ?? "", pad + logoSize + 28, barY + logoSize / 2);

  // Bottom block, laid out upward. Stories leave room for the reply bar.
  let y = H - (story ? 220 : pad);
  ctx.textBaseline = "alphabetic";

  ctx.font = font(500, 34);
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.fillText(displayUrl(d.origin, d.brand.slug), pad, y);
  y -= 72;

  const item = d.item;
  if (item && d.showPrice && item.price !== null) {
    const onSale = item.salePrice !== null && item.salePrice < item.price;
    let x = pad;
    if (onSale) {
      ctx.font = font(800, 36);
      const label = "FIRSAT";
      const bw = ctx.measureText(label).width + 44;
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#e11d48";
      roundRect(ctx, x, y - 56, bw, 68, 34);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.fillText(label, x + 22, y - 9);
      x += bw + 24;

      ctx.shadowBlur = 12;
      ctx.font = font(600, 48);
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      const old = formatPrice(item.price);
      const ow = ctx.measureText(old).width;
      ctx.fillText(old, x, y);
      ctx.fillRect(x, y - 17, ow, 4);
      x += ow + 22;
    }
    ctx.font = font(800, 84);
    ctx.fillStyle = "#fff";
    ctx.fillText(formatPrice(onSale ? item.salePrice! : item.price), x, y + 4);
    y -= 108;
  }

  if (item) {
    ctx.font = font(600, 52);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    const lines = wrapText((s) => ctx.measureText(s).width, item.name, W - pad * 2, 1);
    ctx.fillText(lines[0] ?? "", pad, y);
    y -= 84;
  }

  const headline = d.headline.trim();
  if (headline) {
    const size = story ? 108 : 92;
    ctx.font = font(800, size);
    ctx.fillStyle = "#fff";
    const lines = wrapText((s) => ctx.measureText(s).width, headline, W - pad * 2, story ? 4 : 3);
    const lineHeight = size * 1.1;
    lines.reverse().forEach((line, i) => ctx.fillText(line, pad, y - i * lineHeight));
  }
  ctx.shadowBlur = 0;
}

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
  const [format, setFormat] = useState<ImageFormat>(defaultFormat);
  const [itemId, setItemId] = useState(defaultItemId ?? "");
  const [headline, setHeadline] = useState(headlines[0] ?? "");
  const [showPrice, setShowPrice] = useState(true);
  const [ready, setReady] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const item = items.find((i) => i.id === itemId);

  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && "canShare" in navigator);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    (async () => {
      const [photo, logo] = await Promise.all([loadImage(item?.imageUrl ?? null), loadImage(brand.logoUrl)]);
      await document.fonts.ready;
      if (cancelled || !canvasRef.current) return;
      setPhotoFailed(Boolean(item?.imageUrl) && !photo);
      draw(canvasRef.current, {
        format,
        brand,
        origin: window.location.origin,
        headline,
        item,
        showPrice,
        photo,
        logo,
        font: getComputedStyle(document.body).fontFamily || "sans-serif",
      });
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [format, item, headline, showPrice, brand]);

  function toBlob(): Promise<Blob | null> {
    return new Promise((resolve) => canvasRef.current?.toBlob(resolve, "image/png") ?? resolve(null));
  }
  const fileName = `${brand.slug}-${format === "story" ? "story" : "gonderi"}.png`;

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

  const { width, height } = IMAGE_SIZES[format];

  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="space-y-4">
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium">Boyut</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(IMAGE_SIZES) as ImageFormat[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setFormat(key)}
                aria-pressed={format === key}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  format === key ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent"
                )}
              >
                {IMAGE_SIZES[key].label}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <label htmlFor="image-item" className="text-sm font-medium">
            Ürün fotoğrafı
          </label>
          <select
            id="image-item"
            value={itemId}
            onChange={(e) => setItemId(e.target.value)}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Ürünsüz (sadece işletme rengi)</option>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
                {i.imageUrl ? "" : " (fotoğrafsız)"}
              </option>
            ))}
          </select>
          {item && (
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
          {photoFailed && (
            <p className="text-xs text-destructive">Ürün fotoğrafı yüklenemedi, görsel fotoğrafsız hazırlandı.</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="image-headline" className="text-sm font-medium">
            Görseldeki yazı
          </label>
          {headlines.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {headlines.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHeadline(h)}
                  aria-pressed={headline === h}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs transition-colors",
                    headline === h ? "border-primary bg-primary/10 text-foreground" : "bg-card hover:bg-accent"
                  )}
                >
                  {h}
                </button>
              ))}
            </div>
          )}
          <input
            id="image-headline"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            maxLength={70}
            placeholder="Örn: Bu hafta Fanta 90 ₺"
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <p className="text-xs text-muted-foreground">Kısa tut: 3-7 kelime en iyi okunur.</p>
        </div>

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

      <div className="flex items-start justify-center">
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          role="img"
          aria-label="Paylaşım görseli önizlemesi"
          className={cn(
            "h-auto rounded-xl border shadow-sm transition-opacity",
            format === "story" ? "w-[220px]" : "w-[280px]",
            ready ? "opacity-100" : "opacity-50"
          )}
        />
      </div>
    </div>
  );
}
