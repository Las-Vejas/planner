import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Type checking runs in CI (`npm run typecheck`), not during `next build`:
  // it needs more memory than the build server has.
  typescript: { ignoreBuildErrors: true },
  cacheComponents: true,
  partialPrefetching: true,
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
