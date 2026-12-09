"use client";

import { useEffect } from "react";

// Shared with public/sw.js: the service worker reads this to bump the badge
// when a new-booking push arrives while the panel is closed.
const BADGE_CACHE = "app-badge";
const BADGE_KEY = "/__badge-count";

type BadgeNavigator = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

/**
 * Mirrors the pending-booking count onto the installed app's icon (like the
 * unread count on a messaging app). Runs on every panel render, so confirming
 * or cancelling a booking updates it right away.
 */
export function AppBadgeSync({ count }: { count: number }) {
  useEffect(() => {
    const nav = navigator as BadgeNavigator;
    if (nav.setAppBadge) {
      (count > 0 ? nav.setAppBadge(count) : nav.clearAppBadge?.())?.catch(() => {});
    }
    if ("caches" in window) {
      caches
        .open(BADGE_CACHE)
        .then((cache) => cache.put(BADGE_KEY, new Response(String(count))))
        .catch(() => {});
    }
  }, [count]);

  return null;
}
