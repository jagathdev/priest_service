import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  allowedDevOrigins: ['127.0.0.1', 'localhost', '*.local'],
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${process.env.INTERNAL_API_URL || 'http://localhost:8564'}/api/:path*`,
      },
      {
        source: '/assets/:path*',
        destination: `${process.env.INTERNAL_API_URL || 'http://localhost:8564'}/assets/:path*`,
      },
      {
        source: '/images/:path*',
        destination: `${process.env.INTERNAL_API_URL || 'http://localhost:8564'}/images/:path*`,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "phplexus.astroved.com",
      },
      {
        protocol: "https",
        hostname: "imgs.search.brave.com",
      },
      {
        protocol: "https",
        hostname: "static.vecteezy.com",
      },
      {
        protocol: "https",
        hostname: "www.srimandir.com",
      },
      {
        protocol: "https",
        hostname: "vedamfoundation.com",
      },
      {
        protocol: "https",
        hostname: "cdn.astroved.com",
      },
      {
        protocol: "https",
        hostname: "priestservices.astroved.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
};

export default nextConfig;
