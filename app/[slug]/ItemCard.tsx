"use client";

import { useState } from "react";
import Image from "next/image";
import { ThumbsUp, ThumbsDown, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { logContentView, submitItemReaction } from "@/lib/actions/public-tracking";
import type { BusinessType, ServiceOrItem } from "@/lib/types/database";

interface ItemCardProps {
  item: ServiceOrItem;
  businessType: BusinessType;
  businessId: string;
}

export function ItemCard({ item, businessType, businessId }: ItemCardProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [reaction, setReaction] = useState<"like" | "dislike" | null>(null);
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function handleImageClick() {
    setLightboxOpen(true);
    logContentView(businessId, "item", item.id).catch(() => {});
  }

  function handleReaction(next: "like" | "dislike") {
    setReaction(next);
  }

  function finishReaction(withComment: boolean) {
    if (!reaction) return;
    submitItemReaction(businessId, item.id, reaction, withComment ? comment.trim() || null : null).catch(() => {});
    setSubmitted(true);
  }

  return (
    <>
      <div className="rounded-lg border p-3 shadow-sm">
        <div className="flex items-start gap-3">
          {item.image_url && (
            <button
              type="button"
              onClick={handleImageClick}
              className="shrink-0 rounded-md transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Image
                src={item.image_url}
                alt=""
                width={72}
                height={72}
                unoptimized
                className="h-[72px] w-[72px] rounded-md object-cover"
              />
            </button>
          )}
          <div className="flex flex-1 items-start justify-between gap-4">
            <div>
              <p className="font-medium">{item.name}</p>
              {item.description && <p className="text-sm text-muted-foreground">{item.description}</p>}
              {businessType === "barber" && item.duration_minutes && (
                <p className="text-xs text-muted-foreground">{item.duration_minutes} dk</p>
              )}
            </div>
            <p className="shrink-0 font-medium">{Number(item.price).toFixed(2)} ₺</p>
          </div>
        </div>

        {submitted ? (
          <p className="mt-2 text-xs text-muted-foreground">Geri bildirimin için teşekkürler!</p>
        ) : reaction ? (
          <div className="mt-2 space-y-2">
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="İstersen nedenini yazabilirsin (isteğe bağlı)"
              rows={2}
              className="w-full rounded-md border px-2 py-1.5 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => finishReaction(true)}
                className="rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Gönder
              </button>
              <button
                type="button"
                onClick={() => finishReaction(false)}
                className="rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Geç
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-2 flex items-center gap-4">
            <button
              type="button"
              onClick={() => handleReaction("like")}
              aria-label="Beğen"
              className="flex items-center gap-1 rounded-md p-1 text-muted-foreground transition-colors hover:text-green-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ThumbsUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleReaction("dislike")}
              aria-label="Beğenme"
              className="flex items-center gap-1 rounded-md p-1 text-muted-foreground transition-colors hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ThumbsDown className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {lightboxOpen && item.image_url && (
        <div
          className={cn("fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4")}
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Kapat"
            className="absolute right-4 top-4 rounded-full p-1 text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="h-6 w-6" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element -- arbitrary stored URL, not next/image's allowlisted domains */}
          <img src={item.image_url} alt={item.name} className="max-h-full max-w-full rounded-lg object-contain" />
        </div>
      )}
    </>
  );
}
