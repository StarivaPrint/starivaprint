import type { NextConfig } from "next";
import "./src/env";

const config: NextConfig = {
  cacheComponents: true,
  typedRoutes: true,
  reactCompiler: true,
  devIndicators: false,
  output: "standalone",
  transpilePackages: [
    "@starivaprint/auth",
    "@starivaprint/catalog",
    "@starivaprint/jobs",
    "@starivaprint/orders",
    "@starivaprint/products",
  ],
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default config;
