import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true, // Disable optimization for local development
    domains: [], // No external domains needed for local images
  },
};

export default nextConfig;
