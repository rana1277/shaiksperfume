import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  async redirects() {
    return [
      { source: "/ladies-favourite", destination: "/collections", permanent: true },
      { source: "/gentlemens-favourite", destination: "/collections", permanent: true },
      { source: "/niche-collection", destination: "/collections", permanent: true },
    ];
  },
};

export default nextConfig;
