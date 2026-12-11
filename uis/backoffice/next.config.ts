import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Incrusta el CSS en el HTML en vez de un <link> bloqueante (ver AUDIT.md, P2).
    inlineCss: true,
  },
  /* config options here */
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
