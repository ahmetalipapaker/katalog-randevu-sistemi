"use client";

import { useEffect, type ReactNode } from "react";
import { logPageEvent } from "@/lib/actions/public-tracking";
import { sanitizeSource, sourceFromReferrer } from "@/lib/page-sources";
import type { PageEventKind } from "@/lib/types/database";

const sourceKey = (businessId: string) => `src:${businessId}`;

function isBot(): boolean {
  return typeof navigator !== "undefined" && (navigator.webdriver || /bot|crawl|spider|preview/i.test(navigator.userAgent));
}

/** The visit's source for this tab, so later actions are attributed to it too. */
function currentSource(businessId: string): string {
  return sessionStorage.getItem(sourceKey(businessId)) ?? "direct";
}

export function trackPageEvent(businessId: string, kind: PageEventKind) {
  if (isBot()) return;
  logPageEvent(businessId, kind, currentSource(businessId)).catch(() => {});
}

// Counts one visit per tab session (refreshes don't inflate it).
export function PageVisitTracker({ businessId }: { businessId: string }) {
  useEffect(() => {
    if (isBot()) return;
    const key = sourceKey(businessId);
    if (sessionStorage.getItem(key)) return;
    const tagged = sanitizeSource(new URLSearchParams(window.location.search).get("k"));
    const source = tagged ?? sourceFromReferrer(document.referrer, window.location.hostname.replace(/^www\./, ""));
    sessionStorage.setItem(key, source);
    logPageEvent(businessId, "visit", source).catch(() => {});
  }, [businessId]);
  return null;
}

/** An outbound link (WhatsApp, Instagram, Yol Tarifi) that counts its taps. */
export function TrackedLink({
  businessId,
  kind,
  href,
  className,
  children,
}: {
  businessId: string;
  kind: PageEventKind;
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={() => trackPageEvent(businessId, kind)}
    >
      {children}
    </a>
  );
}
