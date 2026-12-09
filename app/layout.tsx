import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

// App chrome typography (dashboard + auth). Scoped via CSS vars, not a bare
// `body`/`h1` rule, so it never overrides a business's own public-page font
// choice (lib/fonts.ts uses a separate --font-business-* namespace).
const bodyFont = Inter({ subsets: ["latin"], variable: "--font-body" });
const headingFont = Space_Grotesk({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-heading" });

export const metadata: Metadata = {
  title: "Digital Catalog & Appointments",
  description: "Multi-tenant digital catalog and appointment booking for small businesses.",
  // Home-screen install (see app/manifest.ts). On iPhone this is required
  // for push notifications.
  appleWebApp: { capable: true, title: "Panel", statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: "#18181b",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${bodyFont.variable} ${headingFont.variable}`}>{children}</body>
    </html>
  );
}
