import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    const privateRoutes = [
      "/admin/:path*",
      "/checkout/:path*",
      "/my-orders",
      "/CustomerDetails",
      "/login",
      "/signup",
      "/forgot-password",
      "/reset-password",
      "/verify-email",
      "/track-order",
      "/api/orders/track",
    ];
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Content-Type-Options", value: "nosniff" }],
      },
      ...privateRoutes.map((source) => ({
        source,
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      })),
    ];
  },
};

export default nextConfig;
