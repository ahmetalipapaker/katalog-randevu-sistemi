"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { trackPageEvent } from "./PageTracking";

export function ShareButton({ businessId, title, className }: { businessId: string; title: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    // Clean link tagged as a customer share, so the sharer's own source doesn't travel with it.
    const url = `${window.location.origin}${window.location.pathname}?k=paylasim`;
    trackPageEvent(businessId, "share");
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // User closed the share sheet.
      }
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className={cn(
        "flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-medium text-zinc-800 shadow-sm backdrop-blur transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
      {copied ? "Link kopyalandı" : "Paylaş"}
    </button>
  );
}
