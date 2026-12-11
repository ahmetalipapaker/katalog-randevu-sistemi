"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ThumbsUp, ThumbsDown, X } from "lucide-react";
import { cn, formatPrice } from "@/lib/utils";
import { logContentView, submitItemReaction } from "@/lib/actions/public-tracking";
import type { BusinessType, ServiceOrItem } from "@/lib/types/database";

interface ItemCardProps {
  item: ServiceOrItem;
  businessType: BusinessType;
  businessId: string;
  likeCount: number;
  isPopular: boolean;
}

// One like per item per device. There's no customer login, so this is a
// courtesy limit, not a guarantee.
const likedKey = (itemId: string) => `liked:${itemId}`;

export function ItemCard({ item, businessType, businessId, likeCount, isPopular }: ItemCardProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likes, setLikes] = useState(likeCount);
  const [justLiked, setJustLiked] = useState(false);
  const [dislikeOpen, setDislikeOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [dislikeSent, setDislikeSent] = useState(false);
  const onSale = item.sale_price != null && item.sale_price < item.price;

  useEffect(() => {
    setLiked(localStorage.getItem(likedKey(item.id)) === "1");
  }, [item.id]);

  function handleImageClick() {
    setLightboxOpen(true);
    logContentView(businessId, "item", item.id).catch(() => {});
  }

  function handleLike() {
    if (liked) return;
    setLiked(true);
    setJustLiked(true);
    setLikes((n) => n + 1);
    localStorage.setItem(likedKey(item.id), "1");
    submitItemReaction(businessId, item.id, "like", null).catch(() => {});
  }

  function sendDislike() {
    if (!message.trim()) return;
    submitItemReaction(businessId, item.id, "dislike", message).catch(() => {});
    setDislikeSent(true);
    setDislikeOpen(false);
  }

  return (
    <>
      <div
        id={`pitem-${item.id}`}
        className="scroll-mt-20 rounded-2xl border bg-card p-3 shadow-sm transition-shadow duration-200 hover:shadow-md"
      >
        <div className="flex items-start gap-3">
          {item.image_url && (
            <button
              type="button"
              onClick={handleImageClick}
              aria-label={`${item.name} fotoğrafını büyüt`}
              className="shrink-0 overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Image
                src={item.image_url}
                alt=""
                width={80}
                height={80}
                unoptimized
                className="h-20 w-20 object-cover transition-transform duration-300 hover:scale-105"
              />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium leading-snug">{item.name}</p>
              {onSale ? (
                <p className="shrink-0 text-right leading-tight">
                  <span className="block text-xs text-muted-foreground line-through">{formatPrice(item.price)}</span>
                  <span className="font-semibold text-primary">{formatPrice(item.sale_price!)}</span>
                </p>
              ) : (
                <p className="shrink-0 font-semibold text-primary">{formatPrice(item.price)}</p>
              )}
            </div>
            {item.description && <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{item.description}</p>}
            {businessType === "barber" && item.duration_minutes && (
              <p className="mt-0.5 text-xs text-muted-foreground">{item.duration_minutes} dk</p>
            )}

            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {onSale && (
                  <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white">Fırsat</span>
                )}
                {isPopular && (
                  <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">
                    Çok beğenilen
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleLike}
                  aria-pressed={liked}
                  aria-label={liked ? "Beğendin" : "Beğen"}
                  className={cn(
                    "flex items-center gap-1 rounded-full px-2 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    liked ? "text-primary" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  )}
                >
                  <ThumbsUp
                    className={cn("h-4 w-4", justLiked && "pop")}
                    fill={liked ? "currentColor" : "none"}
                    onAnimationEnd={() => setJustLiked(false)}
                  />
                  {likes > 0 && <span className="tabular-nums">{likes}</span>}
                </button>
                {!dislikeSent && (
                  <button
                    type="button"
                    onClick={() => setDislikeOpen((open) => !open)}
                    aria-expanded={dislikeOpen}
                    aria-label="Beğenmedim"
                    className={cn(
                      "rounded-full p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      dislikeOpen ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <ThumbsDown className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {dislikeOpen && (
          <div className="fade-up mt-3 space-y-2 border-t pt-3">
            <label htmlFor={`dislike-${item.id}`} className="text-xs text-muted-foreground">
              Neyi beğenmedin? Bu mesajı sadece işletme görür.
            </label>
            <textarea
              id={`dislike-${item.id}`}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={500}
              rows={2}
              autoFocus
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={sendDislike}
                disabled={!message.trim()}
                className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                İşletmeye gönder
              </button>
              <button
                type="button"
                onClick={() => setDislikeOpen(false)}
                className="rounded-lg px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Vazgeç
              </button>
            </div>
          </div>
        )}
        {dislikeSent && (
          <p className="fade-up mt-2 text-xs text-muted-foreground">Teşekkürler, mesajın işletmeye iletildi.</p>
        )}
      </div>

      {lightboxOpen && item.image_url && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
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
          <img src={item.image_url} alt={item.name} className="zoom-in max-h-full max-w-full rounded-lg object-contain" />
        </div>
      )}
    </>
  );
}
