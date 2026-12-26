import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";
const socket = `${process.env.NEXT_PUBLIC_REVERB_SCHEME === "https" ? "wss" : "ws"}://${process.env.NEXT_PUBLIC_REVERB_HOST ?? "localhost"}:${process.env.NEXT_PUBLIC_REVERB_PORT ?? "8080"}`;

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self' data:",
  `connect-src 'self' ${socket}${dev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "Referrer-Policy", value: "same-origin" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Permissions-Policy", value: "geolocation=(), microphone=(), camera=(self)" },
      ],
    }];
  },
};

export default nextConfig;
