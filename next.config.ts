import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Most pages in TillOrbit are per-user/per-store dynamic data (auth,
  // store-scoped reads), so the static-shell "Cache Components" model
  // isn't a good fit — every page would need manual Suspense boundaries
  // for no real benefit. Keep rendering plain dynamic.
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
