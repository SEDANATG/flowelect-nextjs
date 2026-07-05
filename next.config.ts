import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // API proxy is now handled server-side via src/app/api/hcte/[...path]/route.ts
  // This ensures the WP_API_URL and HCTE_API_SECRET are never exposed to the browser

  // Required for Docker deployment (standalone output)
  output: "standalone",

  // ─── Turbopack ───
  turbopack: {
    root: path.resolve(import.meta.dirname),
  },

  // ─── Security Headers ───
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-XSS-Protection", value: "1; mode=block" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        // Content Security Policy — defense-in-depth against XSS
        {
          key: "Content-Security-Policy",
          value: [
            "default-src 'self'",
            "script-src 'self' 'unsafe-inline' 'unsafe-eval'", // Next.js requires inline + eval for hydration
            "style-src 'self' 'unsafe-inline'",               // Tailwind uses inline styles
            "img-src 'self' data: blob: https:",              // Candidate photos may come from external CDNs
            "font-src 'self'",
            "connect-src 'self'",
            "frame-ancestors 'none'",
            "base-uri 'self'",
            "form-action 'self'",
          ].join("; "),
        },
        // HSTS handled by Cloudflare — uncomment if serving HTTPS directly:
        // { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
      ],
    },
    {
      // Stricter CSP for API routes
      source: "/api/(.*)",
      headers: [
        { key: "Content-Type", value: "application/json" },
        { key: "X-Content-Type-Options", value: "nosniff" },
      ],
    },
  ],
};

export default nextConfig;
