import type { NextConfig } from "next";

// Kept deliberately plain. cacheComponents / partialPrefetching were removed from the
// create-next-app default: they turn "reads data at request time" into build errors,
// which costs time at a hackathon. Everything renders dynamically per request = boring + predictable.
const nextConfig: NextConfig = {
  // PGlite ships WASM + data files; let Node load it as-is instead of bundling it.
  serverExternalPackages: ["@electric-sql/pglite"],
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
