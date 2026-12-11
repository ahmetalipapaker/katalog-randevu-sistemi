"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";

export function QrCodeCard({ slug }: { slug: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [publicUrl, setPublicUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const url = `${window.location.origin}/${slug}`;
    setPublicUrl(url);
    if (canvasRef.current) {
      // Tagged so scans show up as "Masadaki QR kod" in Analiz.
      QRCode.toCanvas(canvasRef.current, `${url}?k=qr`, { width: 160, margin: 1 });
    }
  }, [slug]);

  function handleDownload() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `${slug}-qr.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API can be unavailable (e.g. insecure context); the link is shown as text anyway.
    }
  }

  async function handleShare() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Dijital sayfamız", url: publicUrl });
      } catch {
        // User cancelled the share sheet — nothing to do.
      }
    } else {
      handleCopy();
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border p-4 sm:flex-row sm:items-center">
      <canvas ref={canvasRef} className="h-[160px] w-[160px] shrink-0 self-center rounded-md border" />
      <div className="min-w-0 space-y-2">
        <p className="break-all text-sm text-muted-foreground">{publicUrl}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={handleDownload}>
            QR İndir
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={handleCopy}>
            {copied ? "Kopyalandı!" : "Linki Kopyala"}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={handleShare}>
            Paylaş
          </Button>
        </div>
      </div>
    </div>
  );
}
