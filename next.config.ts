import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "@electric-sql/pglite",
    "@remotion/bundler",
    "@remotion/renderer",
    "pg",
    "esbuild",
  ],
  images: {
    unoptimized: true,
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals = config.externals || [];
      if (Array.isArray(config.externals)) {
        config.externals.push(
          "@remotion/bundler",
          "@remotion/renderer",
          "@electric-sql/pglite",
          "esbuild"
        );
      }
    }
    return config;
  },
};

export default nextConfig;
