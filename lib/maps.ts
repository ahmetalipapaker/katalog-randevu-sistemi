// Turns what an owner pastes (an address and/or a Google Maps share link)
// into a Google Maps directions link for customers. Uses Google's public
// "Maps URLs" format, which needs no API key:
// https://developers.google.com/maps/documentation/urls/get-started

export type LatLng = { lat: number; lng: number };

const GOOGLE_MAPS_HOSTS = [
  /^(www\.)?google\.[a-z.]+$/,
  /^maps\.google\.[a-z.]+$/,
  /^maps\.app\.goo\.gl$/,
  /^goo\.gl$/,
];

/** Short share links (maps.app.goo.gl/…) hide the coordinates behind a redirect. */
export function isShortMapsLink(url: string): boolean {
  try {
    const { hostname } = new URL(url);
    return hostname === "maps.app.goo.gl" || hostname === "goo.gl";
  } catch {
    return false;
  }
}

/** Accepts only http(s) links on a Google Maps host; returns the cleaned link or null. */
export function normalizeMapsUrl(raw: string | null | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (!GOOGLE_MAPS_HOSTS.some((re) => re.test(host))) return null;
  if (/^(www\.)?google\./.test(host) && !url.pathname.startsWith("/maps")) return null;
  return url.toString();
}

function toLatLng(lat: string, lng: string): LatLng | null {
  const a = Number(lat);
  const b = Number(lng);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (Math.abs(a) > 90 || Math.abs(b) > 180) return null;
  return { lat: a, lng: b };
}

/**
 * Reads the place's coordinates out of a full Google Maps link. The pin
 * (!3d…!4d…) is preferred over the map centre (@…), which can be off when
 * the owner had the map scrolled.
 */
export function extractLatLng(url: string): LatLng | null {
  let decoded = url;
  try {
    decoded = decodeURIComponent(url);
  } catch {
    // keep the raw link
  }
  const num = "(-?\\d{1,3}(?:\\.\\d+)?)";
  const patterns = [
    new RegExp(`!3d${num}!4d${num}`),
    new RegExp(`[?&](?:q|query|destination|ll|center)=${num},\\s*${num}`),
    new RegExp(`@${num},${num}`),
  ];
  for (const re of patterns) {
    const m = decoded.match(re);
    if (m) {
      const point = toLatLng(m[1], m[2]);
      if (point) return point;
    }
  }
  return null;
}

/** Directions link that opens the Google Maps app on phones, or null if there is nothing to point at. */
export function buildDirectionsUrl(address: string | null | undefined, mapsUrl: string | null | undefined): string | null {
  const point = mapsUrl ? extractLatLng(mapsUrl) : null;
  const destination = point ? `${point.lat},${point.lng}` : address?.trim();
  if (destination) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
  }
  // A link we could not read coordinates from still opens the place itself.
  return mapsUrl ?? null;
}

/**
 * Small map preview for the customer page. Uses Google's keyless embed
 * (no API key, no billing account); returns null when there is nothing to show.
 */
export function buildMapEmbedUrl(address: string | null | undefined, mapsUrl: string | null | undefined): string | null {
  const point = mapsUrl ? extractLatLng(mapsUrl) : null;
  const query = point ? `${point.lat},${point.lng}` : address?.trim();
  if (!query) return null;
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=16&hl=tr&output=embed`;
}
