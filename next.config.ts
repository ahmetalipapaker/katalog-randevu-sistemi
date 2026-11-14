import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
    ],
  },
  experimental: {
    // Default is 1MB; our logo/cover uploads allow up to 2MB each.
    serverActions: {
      bodySizeLimit: "4mb",
    },
  },
};

export default nextConfig;
