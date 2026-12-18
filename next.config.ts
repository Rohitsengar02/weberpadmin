import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.CODEX_PREVIEW_HOST && {
    allowedDevOrigins: [process.env.CODEX_PREVIEW_HOST],
  }),
  turbopack: {
    root: process.cwd(),
  },
  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion', 'recharts'],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;

// Trigger restart
