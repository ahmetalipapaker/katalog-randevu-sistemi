import type { MetadataRoute } from "next";

// Lets business owners add the panel to their home screen. On iPhone this is
// also what makes notifications possible at all (iOS 16.4+, home screen only).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "İşletme Paneli",
    short_name: "Panel",
    description: "Rezervasyonlarını, kataloğunu ve müşteri yorumlarını tek yerden yönet.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#18181b",
    theme_color: "#18181b",
    lang: "tr",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
