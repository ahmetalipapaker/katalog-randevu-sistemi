"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import type { Area } from "react-easy-crop";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ImageCropDialog } from "./ImageCropDialog";
import { DEFAULT_MAX_SIDE, getCroppedImageBlob } from "@/lib/image-crop";

const MAX_RAW_BYTES = 10 * 1024 * 1024; // sanity ceiling before we even try to load it for cropping
const MAX_OUTPUT_BYTES = 2 * 1024 * 1024; // must match the server's limit in lib/actions/business.ts

interface ImageUploadFieldProps {
  label: string;
  fieldName: string;
  initialUrl: string | null;
  aspect: number;
  cropShape?: "rect" | "round";
  previewClassName: string;
  onPreviewChange?: (url: string | null) => void;
  /** Longest side of the stored image in pixels. */
  maxSide?: number;
}

export function ImageUploadField({
  label,
  fieldName,
  initialUrl,
  aspect,
  cropShape = "rect",
  previewClassName,
  onPreviewChange,
  maxSide = DEFAULT_MAX_SIDE,
}: ImageUploadFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pickerInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(initialUrl);
  const [rawImageSrc, setRawImageSrc] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handlePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;

    setError(null);
    if (file.size > MAX_RAW_BYTES) {
      setError("Fotoğraf çok büyük. En fazla 10 MB'lık bir fotoğraf seç.");
      return;
    }
    setRawImageSrc(URL.createObjectURL(file));
  }

  function handleCropCancel() {
    setRawImageSrc(null);
  }

  async function handleCropConfirm(cropPixels: Area) {
    if (!rawImageSrc) return;
    try {
      const blob = await getCroppedImageBlob(rawImageSrc, cropPixels, maxSide);
      if (blob.size > MAX_OUTPUT_BYTES) {
        setError("Kırptığın alan çok büyük kaldı. Daha küçük bir alan seç.");
        return;
      }
      const ext = blob.type === "image/webp" ? "webp" : "jpg";
      const file = new File([blob], `${fieldName}.${ext}`, { type: blob.type });

      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      if (fileInputRef.current) {
        fileInputRef.current.files = dataTransfer.files;
      }

      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
      onPreviewChange?.(url);
      setError(null);
      setRawImageSrc(null);
    } catch {
      setError("Görsel kırpılamadı, tekrar deneyin.");
    }
  }

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {previewUrl && (
        <Image src={previewUrl} alt="" width={400} height={400} unoptimized className={previewClassName} />
      )}
      <input ref={fileInputRef} type="file" name={fieldName} className="hidden" />
      <input
        ref={pickerInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={handlePick}
      />
      <div>
        <Button type="button" variant="outline" size="sm" onClick={() => pickerInputRef.current?.click()}>
          {previewUrl ? "Görseli Değiştir" : "Görsel Seç"}
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">Fotoğrafı seçtikten sonra kırpabilirsin.</p>

      <ImageCropDialog
        open={!!rawImageSrc}
        imageSrc={rawImageSrc}
        aspect={aspect}
        cropShape={cropShape}
        onCancel={handleCropCancel}
        onConfirm={handleCropConfirm}
      />
    </div>
  );
}
