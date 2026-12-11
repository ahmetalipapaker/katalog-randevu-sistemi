export interface CropPixels {
  x: number;
  y: number;
  width: number;
  height: number;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", (error) => reject(error));
    image.src = url;
  });
}

/** Longest side, in pixels, that an uploaded photo is scaled down to. */
export const DEFAULT_MAX_SIDE = 1200;

/** Output size for a crop: never upscaled, longest side capped at maxSide. */
export function scaledSize(width: number, height: number, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

// Photos are stored as WebP (JPEG where the browser can't encode WebP, e.g.
// older Safari, which silently returns PNG instead). A phone photo drops from
// 2-5 MB to roughly 100-250 KB, which is what every page view downloads.
async function encodePhoto(canvas: HTMLCanvasElement): Promise<Blob> {
  const webp = await canvasToBlob(canvas, "image/webp", 0.82);
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await canvasToBlob(canvas, "image/jpeg", 0.85);
  if (jpeg) return jpeg;
  throw new Error("Görsel oluşturulamadı.");
}

export async function getCroppedImageBlob(
  imageSrc: string,
  crop: CropPixels,
  maxSide: number = DEFAULT_MAX_SIDE
): Promise<Blob> {
  const image = await loadImage(imageSrc);
  const canvas = document.createElement("canvas");
  const size = scaledSize(crop.width, crop.height, maxSide);
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context alınamadı.");

  // Zooming out (minZoom < 1) can leave the crop area partly outside the
  // source image; fill white first so that shows as white padding instead
  // of black (JPEG has no alpha channel) or transparent-looking gaps.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
  return encodePhoto(canvas);
}

/** Shrinks a whole picked photo (no cropping), e.g. one sent to the AI assistant. */
export async function shrinkImageFile(file: File, maxSide: number = DEFAULT_MAX_SIDE): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const blob = await getCroppedImageBlob(
      url,
      { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight },
      maxSide
    );
    // Keep the original when it was already smaller (e.g. a tiny PNG icon).
    if (blob.size >= file.size) return file;
    const ext = blob.type === "image/webp" ? "webp" : "jpg";
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "") || "foto"}.${ext}`, { type: blob.type });
  } finally {
    URL.revokeObjectURL(url);
  }
}
