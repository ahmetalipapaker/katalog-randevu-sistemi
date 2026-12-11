// Canvas drawing for the Paylaşım Stüdyosu image maker. Browser-only.
// Layout rules: everything is laid out on a 1080 px wide canvas; text
// blocks are measured first and shrunk until they fit their box, so long
// names or headlines never run off the image.

import { formatPrice } from "@/lib/utils";
import {
  applyFilters,
  coverRect,
  displayUrl,
  fitLine,
  IMAGE_SIZES,
  isLightColor,
  shade,
  TEXT_SIZES,
  wrapText,
  type ImageFormat,
  type PhotoFilters,
  type TemplateKey,
  type TextPosition,
  type TextSize,
} from "@/lib/social/post-image";

export type DrawItem = {
  name: string;
  price: number | null;
  salePrice: number | null;
  photo: CanvasImageSource | null;
};

export type DrawOptions = {
  format: ImageFormat;
  mode: "single" | "menu";
  template: TemplateKey;
  brand: { name: string; themeColor: string | null; slug: string };
  logo: HTMLImageElement | null;
  origin: string;
  headline: string;
  textPosition: TextPosition;
  textSize: TextSize;
  badge: string;
  dateLine: string;
  cta: string;
  /** Single mode: the product (photo already filtered), or a custom photo with no product. */
  item: DrawItem | null;
  photo: CanvasImageSource | null;
  showPrice: boolean;
  menuItems: DrawItem[];
  fonts: { body: string; headline: string; headlineWeight: number };
};

type Scheme = { text: string; sub: string; muted: string; shadow: boolean; badge: string; card: string };

const ON_DARK: Omit<Scheme, "badge"> = {
  text: "#ffffff",
  sub: "rgba(255,255,255,0.92)",
  muted: "rgba(255,255,255,0.75)",
  shadow: true,
  card: "rgba(255,255,255,0.12)",
};
const ON_LIGHT: Omit<Scheme, "badge"> = {
  text: "#1c1917",
  sub: "#292524",
  muted: "#57534e",
  shadow: false,
  card: "rgba(255,255,255,0.85)",
};
const SALE_RED = "#e11d48";
const MINIMAL_BG = "#f6f3ee";

/** Draws the photo scaled to cover maxW x maxH onto a new canvas and applies the filters once. */
export function preparePhoto(img: HTMLImageElement, filters: PhotoFilters, maxSide = 1920): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.naturalWidth * scale));
  c.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  if (filters.brightness || filters.warmth || filters.saturation) {
    const data = ctx.getImageData(0, 0, c.width, c.height);
    applyFilters(data.data, filters);
    ctx.putImageData(data, 0, 0);
  }
  return c;
}

function sizeOf(src: CanvasImageSource): { w: number; h: number } {
  if (src instanceof HTMLImageElement) return { w: src.naturalWidth, h: src.naturalHeight };
  const s = src as HTMLCanvasElement;
  return { w: s.width, h: s.height };
}

function drawCover(ctx: CanvasRenderingContext2D, src: CanvasImageSource, x: number, y: number, w: number, h: number) {
  const { w: sw0, h: sh0 } = sizeOf(src);
  const { sx, sy, sw, sh } = coverRect(sw0, sh0, w, h);
  ctx.drawImage(src, sx, sy, sw, sh, x, y, w, h);
}

function circles(ctx: CanvasRenderingContext2D, W: number, H: number, color = "rgba(255,255,255,0.07)") {
  ctx.fillStyle = color;
  for (const [x, y, r] of [
    [W * 0.9, H * 0.12, W * 0.42],
    [W * 0.05, H * 0.55, W * 0.3],
    [W * 0.75, H * 0.85, W * 0.22],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function brandGradient(ctx: CanvasRenderingContext2D, color: string | null, x: number, y: number, w: number, h: number) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, shade(color, 0.05));
  g.addColorStop(1, shade(color, -0.6));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

function setShadow(ctx: CanvasRenderingContext2D, on: boolean) {
  ctx.shadowColor = on ? "rgba(0,0,0,0.4)" : "transparent";
  ctx.shadowBlur = on ? 14 : 0;
}

function drawBrandBar(ctx: CanvasRenderingContext2D, o: DrawOptions, x: number, y: number, scheme: Scheme, maxW: number) {
  const size = 104;
  ctx.save();
  setShadow(ctx, false);
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2 + 5, 0, Math.PI * 2);
  ctx.fillStyle = scheme.shadow ? "#fff" : "rgba(0,0,0,0.08)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.clip();
  if (o.logo) {
    drawCover(ctx, o.logo, x, y, size, size);
  } else {
    ctx.fillStyle = shade(o.brand.themeColor, -0.1);
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = "#fff";
    ctx.font = `700 52px ${o.fonts.body}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(o.brand.name.trim().charAt(0).toLocaleUpperCase("tr-TR"), x + size / 2, y + size / 2 + 2);
  }
  ctx.restore();
  ctx.save();
  setShadow(ctx, scheme.shadow);
  ctx.fillStyle = scheme.text;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `700 44px ${o.fonts.body}`;
  const measure = (s: string) => ctx.measureText(s).width;
  ctx.fillText(fitLine(measure, o.brand.name, maxW - size - 28), x + size + 28, y + size / 2);
  ctx.restore();
  return size;
}

// ---------------------------------------------------------------------------
// Text block: a stack of rows measured at a given scale, shrunk until it fits.

type Row = { h: number; draw: (top: number) => void };
type Align = "left" | "center";

type BlockParts = {
  badge?: string;
  headline?: string;
  headlineLines?: number;
  itemName?: string;
  price?: { price: number; salePrice: number | null } | null;
  dateLine?: string;
  cta?: string;
  url?: string;
};

function buildRows(
  ctx: CanvasRenderingContext2D,
  o: DrawOptions,
  scheme: Scheme,
  parts: BlockParts,
  x: number,
  width: number,
  align: Align,
  base: number,
  k: number
): Row[] {
  const rows: Row[] = [];
  const measure = (s: string) => ctx.measureText(s).width;
  const startX = (w: number) => (align === "center" ? x + (width - w) / 2 : x);
  const body = (weight: number, px: number) => `${weight} ${Math.round(px)}px ${o.fonts.body}`;

  if (parts.badge) {
    const px = 36 * k;
    const h = px + 32;
    rows.push({
      h: h + 22 * k,
      draw: (top) => {
        ctx.font = body(800, px);
        const label = fitLine(measure, parts.badge!.toLocaleUpperCase("tr-TR"), width - 44);
        const w = measure(label) + 44 * k;
        const bx = startX(w);
        setShadow(ctx, false);
        ctx.fillStyle = scheme.badge;
        ctx.beginPath();
        ctx.roundRect(bx, top, w, h, h / 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.textAlign = "left";
        ctx.fillText(label, bx + 22 * k, top + 16);
      },
    });
  }

  if (parts.headline?.trim()) {
    const px = base * k;
    ctx.font = `${o.fonts.headlineWeight} ${Math.round(px)}px ${o.fonts.headline}`;
    const lines = wrapText(measure, parts.headline, width, parts.headlineLines ?? 3);
    const lh = px * 1.12;
    rows.push({
      h: lines.length * lh + 14 * k,
      draw: (top) => {
        ctx.font = `${o.fonts.headlineWeight} ${Math.round(px)}px ${o.fonts.headline}`;
        setShadow(ctx, scheme.shadow);
        ctx.fillStyle = scheme.text;
        lines.forEach((line, i) => {
          ctx.textAlign = align;
          ctx.fillText(line, align === "center" ? x + width / 2 : x, top + i * lh);
        });
      },
    });
  }

  if (parts.itemName) {
    const px = 50 * k;
    rows.push({
      h: px + 18 * k,
      draw: (top) => {
        ctx.font = body(600, px);
        setShadow(ctx, scheme.shadow);
        ctx.fillStyle = scheme.sub;
        ctx.textAlign = align;
        ctx.fillText(fitLine(measure, parts.itemName!, width), align === "center" ? x + width / 2 : x, top);
      },
    });
  }

  if (parts.price) {
    const { price, salePrice } = parts.price;
    const onSale = salePrice !== null && salePrice < price;
    const big = 84 * k;
    const small = 48 * k;
    rows.push({
      h: big + 20 * k,
      draw: (top) => {
        setShadow(ctx, scheme.shadow);
        ctx.textAlign = "left";
        const now = formatPrice(onSale ? salePrice! : price);
        const old = formatPrice(price);
        ctx.font = body(800, big);
        const nw = measure(now);
        ctx.font = body(600, small);
        const ow = onSale ? measure(old) + 24 * k : 0;
        let px = startX(nw + ow);
        if (onSale) {
          ctx.fillStyle = scheme.muted;
          const oy = top + big - small - 6 * k;
          ctx.fillText(old, px, oy);
          ctx.fillRect(px, oy + small * 0.5, ow - 24 * k, Math.max(3, 4 * k));
          px += ow;
        }
        ctx.font = body(800, big);
        ctx.fillStyle = onSale && !scheme.shadow ? SALE_RED : scheme.text;
        ctx.fillText(now, px, top);
      },
    });
  }

  if (parts.dateLine?.trim()) {
    const px = 40 * k;
    const h = px + 28 * k;
    rows.push({
      h: h + 22 * k,
      draw: (top) => {
        ctx.font = body(700, px);
        const label = fitLine(measure, parts.dateLine!.trim(), width - 48 * k);
        const w = measure(label) + 48 * k;
        const bx = startX(w);
        setShadow(ctx, false);
        ctx.strokeStyle = scheme.text;
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = Math.max(3, 4 * k);
        ctx.beginPath();
        ctx.roundRect(bx, top, w, h, h / 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        setShadow(ctx, scheme.shadow);
        ctx.fillStyle = scheme.text;
        ctx.textAlign = "left";
        ctx.fillText(label, bx + 24 * k, top + 14 * k);
      },
    });
  }

  if (parts.cta?.trim()) {
    const px = 40 * k;
    rows.push({
      h: px + 20 * k,
      draw: (top) => {
        ctx.font = body(700, px);
        setShadow(ctx, scheme.shadow);
        ctx.fillStyle = scheme.text;
        ctx.textAlign = align;
        ctx.fillText(fitLine(measure, `→ ${parts.cta!.trim()}`, width), align === "center" ? x + width / 2 : x, top);
      },
    });
  }

  if (parts.url) {
    const px = 32 * k;
    rows.push({
      h: px + 8 * k,
      draw: (top) => {
        ctx.font = body(500, px);
        setShadow(ctx, scheme.shadow);
        ctx.fillStyle = scheme.muted;
        ctx.textAlign = align;
        ctx.fillText(fitLine(measure, parts.url!, width), align === "center" ? x + width / 2 : x, top);
      },
    });
  }
  return rows;
}

/** Lays the block out in [top, bottom], shrinking it until it fits. Returns the block's top and bottom. */
function drawBlock(
  ctx: CanvasRenderingContext2D,
  o: DrawOptions,
  scheme: Scheme,
  parts: BlockParts,
  box: { x: number; width: number; top: number; bottom: number },
  position: TextPosition,
  align: Align,
  base: number
): { top: number; bottom: number } {
  const avail = box.bottom - box.top;
  let rows: Row[] = [];
  let total = 0;
  for (const k of [1, 0.9, 0.8, 0.7, 0.6, 0.5]) {
    rows = buildRows(ctx, o, scheme, parts, box.x, box.width, align, base, k);
    total = rows.reduce((s, r) => s + r.h, 0);
    if (total <= avail) break;
  }
  let y = position === "top" ? box.top : position === "center" ? box.top + (avail - total) / 2 : box.bottom - total;
  y = Math.max(box.top, y);
  const start = y;
  ctx.save();
  ctx.textBaseline = "top";
  for (const r of rows) {
    r.draw(y);
    y += r.h;
  }
  ctx.restore();
  return { top: start, bottom: y };
}

function drawPhotoBox(
  ctx: CanvasRenderingContext2D,
  o: DrawOptions,
  photo: CanvasImageSource | null,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();
  if (photo) {
    drawCover(ctx, photo, x, y, w, h);
  } else {
    brandGradient(ctx, o.brand.themeColor, x, y, w, h);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.arc(x + w * 0.8, y + h * 0.2, Math.min(w, h) * 0.45, 0, Math.PI * 2);
    ctx.fill();
    if (o.logo) {
      const s = Math.min(w, h) * 0.4;
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, s / 2, 0, Math.PI * 2);
      ctx.clip();
      drawCover(ctx, o.logo, x + w / 2 - s / 2, y + h / 2 - s / 2, s, s);
    }
  }
  ctx.restore();
}

function singleParts(o: DrawOptions, url: string, withPrice = true): BlockParts {
  const item = o.item;
  return {
    badge: o.badge,
    headline: o.headline,
    headlineLines: o.format === "story" ? 4 : 3,
    itemName: item && item.name !== o.headline.trim() ? item.name : undefined,
    price: withPrice && item && o.showPrice && item.price !== null ? { price: item.price, salePrice: item.salePrice } : null,
    dateLine: o.dateLine,
    cta: o.cta,
    url,
  };
}

function drawPriceTag(ctx: CanvasRenderingContext2D, o: DrawOptions, cx: number, cy: number, r: number) {
  const item = o.item;
  if (!item || item.price === null || !o.showPrice) return;
  const onSale = item.salePrice !== null && item.salePrice < item.price;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 30;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = onSale ? SALE_RED : shade(o.brand.themeColor, -0.15);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  const measure = (s: string) => ctx.measureText(s).width;
  const now = formatPrice(onSale ? item.salePrice! : item.price);
  let px = r * 0.62;
  ctx.font = `800 ${Math.round(px)}px ${o.fonts.body}`;
  while (measure(now) > r * 1.6 && px > 20) {
    px -= 4;
    ctx.font = `800 ${Math.round(px)}px ${o.fonts.body}`;
  }
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(now, cx, cy + (onSale ? px * 0.25 : 0));
  if (onSale) {
    const old = formatPrice(item.price);
    const op = Math.round(px * 0.45);
    ctx.font = `600 ${op}px ${o.fonts.body}`;
    ctx.globalAlpha = 0.85;
    const ow = measure(old);
    const oy = cy - px * 0.55;
    ctx.fillText(old, cx, oy);
    ctx.fillRect(cx - ow / 2, oy - 2, ow, Math.max(3, op * 0.08));
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/**
 * Photo box plus text box for the framed and minimal templates: stacked on a
 * Story, side by side on a square post where stacking leaves no room for text.
 */
function photoLayout(story: boolean, W: number, H: number, pad: number, top: number, footer: number) {
  if (story) {
    const h = H * 0.4;
    return {
      x: pad,
      y: top,
      w: W - pad * 2,
      h,
      text: { x: pad, width: W - pad * 2, top: top + h + 56, bottom: H - footer },
    };
  }
  const w = (W - pad * 2) * 0.48;
  const h = H - footer - top;
  return {
    x: pad,
    y: top,
    w,
    h,
    text: { x: pad + w + 48, width: W - pad * 2 - w - 48, top, bottom: H - footer },
  };
}

// ---------------------------------------------------------------------------

export function drawPostImage(canvas: HTMLCanvasElement, o: DrawOptions) {
  const { width: W, height: H } = IMAGE_SIZES[o.format];
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingQuality = "high";
  const story = o.format === "story";
  const pad = 72;
  const barY = story ? 170 : pad;
  const footer = story ? 200 : pad;
  const url = displayUrl(o.origin, o.brand.slug);
  const lightBrand = isLightColor(o.brand.themeColor);
  const onBrand: Scheme = { ...(lightBrand ? ON_LIGHT : ON_DARK), badge: SALE_RED };
  const onPhoto: Scheme = { ...ON_DARK, badge: SALE_RED };
  const minimal: Scheme = { ...ON_LIGHT, badge: shade(o.brand.themeColor, -0.2) };
  const scale = TEXT_SIZES[o.textSize].scale;

  if (o.mode === "menu") return drawMenu(ctx, o, W, H, barY, footer, url, scale);

  const photo = o.photo;
  switch (o.template) {
    case "classic":
    case "pricetag": {
      brandGradient(ctx, o.brand.themeColor, 0, 0, W, H);
      const pos: TextPosition = o.template === "pricetag" ? "bottom" : o.textPosition;
      if (photo) {
        drawCover(ctx, photo, 0, 0, W, H);
        const g =
          pos === "top" ? ctx.createLinearGradient(0, H * 0.75, 0, 0) : ctx.createLinearGradient(0, H * 0.3, 0, H);
        if (pos === "center") {
          ctx.fillStyle = "rgba(0,0,0,0.45)";
          ctx.fillRect(0, 0, W, H);
        } else {
          g.addColorStop(0, "rgba(0,0,0,0)");
          g.addColorStop(0.55, "rgba(0,0,0,0.55)");
          g.addColorStop(1, "rgba(0,0,0,0.85)");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, W, H);
        }
        const top = ctx.createLinearGradient(0, 0, 0, barY + 250);
        top.addColorStop(0, "rgba(0,0,0,0.45)");
        top.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = top;
        ctx.fillRect(0, 0, W, barY + 250);
      } else {
        circles(ctx, W, H);
      }
      const scheme = photo ? onPhoto : onBrand;
      const barH = drawBrandBar(ctx, o, pad, barY, scheme, W - pad * 2);
      let boxTop = barY + barH + 56;
      if (o.template === "pricetag") {
        const r = story ? 190 : 150;
        drawPriceTag(ctx, o, W - pad - r, boxTop + r, r);
        boxTop += r * 2 + 40;
      }
      drawBlock(
        ctx,
        o,
        scheme,
        singleParts(o, url, o.template !== "pricetag"),
        { x: pad, width: W - pad * 2, top: boxTop, bottom: H - footer },
        pos,
        "left",
        (story ? 108 : 92) * scale
      );
      break;
    }

    case "framed": {
      brandGradient(ctx, o.brand.themeColor, 0, 0, W, H);
      circles(ctx, W, H);
      const barH = drawBrandBar(ctx, o, pad, barY, onBrand, W - pad * 2);
      const card = photoLayout(story, W, H, pad, barY + barH + 48, footer);
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.35)";
      ctx.shadowBlur = 40;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.roundRect(card.x - 12, card.y - 12, card.w + 24, card.h + 24, 52);
      ctx.fill();
      ctx.restore();
      drawPhotoBox(ctx, o, photo, card.x, card.y, card.w, card.h, 42);
      drawBlock(ctx, o, onBrand, singleParts(o, url), card.text, o.textPosition, "left", (story ? 92 : 66) * scale);
      break;
    }

    case "split": {
      const photoH = story ? H * 0.56 : H * 0.44;
      if (photo) drawCover(ctx, photo, 0, 0, W, photoH + 60);
      else drawPhotoBox(ctx, o, null, 0, 0, W, photoH + 60, 0);
      const top = ctx.createLinearGradient(0, 0, 0, barY + 220);
      top.addColorStop(0, "rgba(0,0,0,0.45)");
      top.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = top;
      ctx.fillRect(0, 0, W, barY + 220);
      drawBrandBar(ctx, o, pad, barY, onPhoto, W - pad * 2);
      // Panel with a gentle curve where it meets the photo.
      const panel = ctx.createLinearGradient(0, photoH, 0, H);
      panel.addColorStop(0, shade(o.brand.themeColor, 0));
      panel.addColorStop(1, shade(o.brand.themeColor, -0.35));
      ctx.fillStyle = panel;
      ctx.beginPath();
      ctx.moveTo(0, photoH + 40);
      ctx.quadraticCurveTo(W / 2, photoH - 50, W, photoH + 40);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
      drawBlock(
        ctx,
        o,
        { ...onBrand, shadow: false },
        singleParts(o, url),
        { x: pad, width: W - pad * 2, top: photoH + 70, bottom: H - footer },
        o.textPosition,
        "left",
        (story ? 96 : 72) * scale
      );
      break;
    }

    case "minimal": {
      ctx.fillStyle = MINIMAL_BG;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = shade(o.brand.themeColor, -0.1);
      ctx.fillRect(0, 0, W, 14);
      const barH = drawBrandBar(ctx, o, pad, barY, minimal, W - pad * 2);
      const box = photoLayout(story, W, H, pad, barY + barH + 48, footer);
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.12)";
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 12;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.w, box.h, 32);
      ctx.fill();
      ctx.restore();
      drawPhotoBox(ctx, o, photo, box.x, box.y, box.w, box.h, 32);
      drawBlock(
        ctx,
        o,
        minimal,
        singleParts(o, url),
        box.text,
        o.textPosition,
        story ? "center" : "left",
        (story ? 92 : 66) * scale
      );
      break;
    }
  }
}

function drawMenu(
  ctx: CanvasRenderingContext2D,
  o: DrawOptions,
  W: number,
  H: number,
  barY: number,
  footer: number,
  url: string,
  scale: number
) {
  const pad = 72;
  const light = o.template === "minimal";
  let scheme: Scheme;
  if (light) {
    ctx.fillStyle = MINIMAL_BG;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = shade(o.brand.themeColor, -0.1);
    ctx.fillRect(0, 0, W, 14);
    scheme = { ...ON_LIGHT, badge: shade(o.brand.themeColor, -0.2), card: "#ffffff" };
  } else {
    brandGradient(ctx, o.brand.themeColor, 0, 0, W, H);
    circles(ctx, W, H);
    scheme = { ...(isLightColor(o.brand.themeColor) ? ON_LIGHT : ON_DARK), badge: SALE_RED };
  }
  const story = o.format === "story";
  const barH = drawBrandBar(ctx, o, pad, barY, scheme, W - pad * 2);

  // Header (badge, title, date) and footer (call to action, address).
  const head = drawBlock(
    ctx,
    o,
    scheme,
    { badge: o.badge, headline: o.headline || "Menümüz", headlineLines: 2, dateLine: o.dateLine },
    { x: pad, width: W - pad * 2, top: barY + barH + 48, bottom: barY + barH + 48 + (story ? 420 : 260) },
    "top",
    "center",
    (story ? 96 : 72) * scale
  );
  ctx.save();
  ctx.textBaseline = "top";
  const footRows = buildRows(ctx, o, scheme, { cta: o.cta, url }, pad, W - pad * 2, "center", 0, story ? 1 : 0.85);
  const footH = footRows.reduce((s, r) => s + r.h, 0);
  let fy = H - footer - footH;
  for (const r of footRows) {
    r.draw(fy);
    fy += r.h;
  }
  ctx.restore();

  const items = o.menuItems;
  if (items.length === 0) return;
  const listTop = head.bottom + 32;
  const listBottom = H - footer - footH - 40;
  const gap = 18;
  const rowH = Math.min(story ? 200 : 150, (listBottom - listTop - gap * (items.length - 1)) / items.length);
  const withThumbs = items.some((i) => i.photo);
  // A short list sits in the middle of the free space instead of hugging the title.
  const listH = items.length * rowH + gap * (items.length - 1);
  const offset = Math.max(0, (listBottom - listTop - listH) / 2);
  const measure = (s: string) => ctx.measureText(s).width;

  items.forEach((item, i) => {
    const y = listTop + offset + i * (rowH + gap);
    ctx.save();
    setShadow(ctx, false);
    ctx.fillStyle = scheme.card;
    ctx.beginPath();
    ctx.roundRect(pad, y, W - pad * 2, rowH, 28);
    ctx.fill();
    ctx.restore();

    const inner = 16;
    let x = pad + inner + 8;
    if (withThumbs) {
      const s = rowH - inner * 2;
      drawPhotoBox(ctx, o, item.photo, pad + inner, y + inner, s, s, 20);
      x = pad + inner + s + 28;
    }
    const right = W - pad - 32;
    const onSale = item.price !== null && item.salePrice !== null && item.salePrice < item.price;
    const pricePx = Math.min(56, rowH * 0.34);
    const namePx = Math.min(48, rowH * 0.3);
    const cy = y + rowH / 2;

    ctx.save();
    ctx.textBaseline = "middle";
    // Light cards on a dark background keep dark text.
    const cardText = light || !scheme.shadow ? ON_LIGHT.text : ON_DARK.text;
    const cardMuted = light || !scheme.shadow ? ON_LIGHT.muted : ON_DARK.muted;
    let priceW = 0;
    if (item.price !== null) {
      const now = formatPrice(onSale ? item.salePrice! : item.price);
      ctx.font = `800 ${Math.round(pricePx)}px ${o.fonts.body}`;
      priceW = measure(now);
      // Red only reads well on a light card; on brand-colored cards the strike-through says "sale".
      ctx.fillStyle = onSale && cardText === ON_LIGHT.text ? SALE_RED : cardText;
      ctx.textAlign = "right";
      ctx.fillText(now, right, onSale ? cy + pricePx * 0.28 : cy);
      if (onSale) {
        const old = formatPrice(item.price);
        const op = Math.round(pricePx * 0.55);
        ctx.font = `600 ${op}px ${o.fonts.body}`;
        const ow = measure(old);
        ctx.fillStyle = cardMuted;
        const oy = cy - pricePx * 0.42;
        ctx.fillText(old, right, oy);
        ctx.fillRect(right - ow, oy, ow, Math.max(3, op * 0.08));
        priceW = Math.max(priceW, ow);
      }
    }
    ctx.font = `600 ${Math.round(namePx)}px ${o.fonts.body}`;
    ctx.fillStyle = cardText;
    ctx.textAlign = "left";
    ctx.fillText(fitLine(measure, item.name, right - priceW - 32 - x), x, cy);
    ctx.restore();
  });
}
