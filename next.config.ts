import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * Security headers applied to every route.
 *
 * CSP is deliberately static (evaluated at build time) rather than
 * nonce-based (which would require middleware.ts). This is a pragmatic
 * first-release choice: it keeps next.config.ts self-contained and works
 * with static rendering, but it requires 'unsafe-inline' for scripts
 * because Next.js injects inline hydration code.
 *
 * Hardening path for later: move CSP into middleware.ts with per-request
 * nonces and drop 'unsafe-inline' from script-src.
 */
const securityHeaders = [
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Cross-Origin-Opener-Policy",
    value: "same-origin",
  },
  {
    key: "Cross-Origin-Resource-Policy",
    value: "same-origin",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // Next.js hydration needs inline scripts. 'unsafe-eval' is dev-only.
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
      // Tailwind and Next.js inject styles inline.
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://res.cloudinary.com https://*.cloudinary.com https://image.mux.com https://*.supabase.co https://maps.googleapis.com https://api.mapbox.com",
      // Fonts are self-hosted per DESIGN_SYSTEM.md §4.1 — no Google Fonts.
      "font-src 'self'",
      // Supabase REST, Auth, Realtime (wss) and Edge Functions.
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
      "frame-src 'none'",
      "worker-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "upgrade-insecure-requests",
    ].join("; "),
  },
  // HSTS is only meaningful over HTTPS. Vercel terminates TLS, so this is
  // safe to send in production. Omitted in dev so localhost stays usable.
  ...(isDev
    ? []
    : [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,

  poweredByHeader: false,

  experimental: {
    authInterrupts: true,
  },

  compress: true,

  productionBrowserSourceMaps: false,

  // Fail the build on ESLint and TypeScript errors. These are the defaults,
  // stated explicitly so the intent survives future edits.
  eslint: {
    ignoreDuringBuilds: false,
  },
  typescript: {
    ignoreBuildErrors: false,
  },

  images: {
    // Approved external image hosts, per docs/ARCHITECTURE.md.
    // `images.domains` is deprecated — remotePatterns is the correct form.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "**.cloudinary.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "image.mux.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "**.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "maps.googleapis.com",
        pathname: "/maps/api/staticmap/**",
      },
      {
        protocol: "https",
        hostname: "api.mapbox.com",
        pathname: "/styles/v1/**",
      },
    ],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 604800,
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;