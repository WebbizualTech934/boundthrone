import type { NextConfig } from "next";

const useWorkerThreads =
  !process.env.NETLIFY && process.versions.node.startsWith("25.");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    unoptimized: true,
  },
  ...(useWorkerThreads
    ? {
        experimental: {
          turbopackPluginRuntimeStrategy: "forceWorkerThreads",
        },
      }
    : {}),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
