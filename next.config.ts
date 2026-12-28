import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Type checking runs in CI (`npm run typecheck`), not during `next build`:
  // it needs more memory than the build server has.
  typescript: { ignoreBuildErrors: true },
  cacheComponents: true,
  partialPrefetching: true,
  // Workout screenshots are sent to a server action. The browser shrinks them first.
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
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
