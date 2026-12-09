// Service worker for the business panel: shows push notifications for new
// bookings and opens the right page when one is tapped. No offline caching.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Pending-booking count shown on the installed app's icon. The panel writes
// the real number here (components/dashboard/AppBadgeSync.tsx); a new-booking
// push bumps it by one until the panel is opened again.
const BADGE_CACHE = "app-badge";
const BADGE_KEY = "/__badge-count";

async function bumpBadge() {
  if (!self.navigator.setAppBadge) return;
  try {
    const cache = await caches.open(BADGE_CACHE);
    const res = await cache.match(BADGE_KEY);
    const current = res ? parseInt(await res.text(), 10) || 0 : 0;
    const next = current + 1;
    await cache.put(BADGE_KEY, new Response(String(next)));
    await self.navigator.setAppBadge(next);
  } catch {
    /* badges are best-effort */
  }
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Yeni bildirim";
  event.waitUntil(Promise.all([
    data.badge === "increment" ? bumpBadge() : Promise.resolve(),
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/pwa-icon/192",
      badge: "/pwa-icon/192",
      tag: data.tag,
      data: { url: data.url || "/dashboard" },
    }),
  ]));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/dashboard", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      // Prefer an open panel tab: move it to the booking's day and bring it forward.
      const panel =
        windows.find((c) => new URL(c.url).pathname.startsWith("/dashboard")) ||
        windows.find((c) => c.url.startsWith(self.location.origin));
      if (panel) {
        try {
          // navigate() only works on tabs this worker controls; otherwise fall through.
          await panel.focus();
          if (await panel.navigate(url)) return;
        } catch {
          /* open a fresh window below */
        }
      }
      await self.clients.openWindow(url);
    })()
  );
});
