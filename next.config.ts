import type { NextConfig } from "next";

// NOTE: dev/build scripts (package.json) run Next with `--webpack` because Turbopack
// (the Next 16 default) deterministically corrupts the generated CSS for Tailwind v4.1
// `data-[state=...]:fade-in-0/fade-out-0` arbitrary variants on this machine (NUL bytes
// in the emitted selector -> "Parsing CSS source code failed" -> every page 500s).
// Standalone PostCSS produces clean output, so webpack is the safe path. Keep --webpack!
const nextConfig: NextConfig = {
  output: "standalone",

  /* ── Dev-origin protection (Next 16) ──
     Allow local loopback origins in dev, otherwise Next blocks the webpack-HMR
     socket and font requests for clients that report a cross-origin Origin
     (e.g. a proxied preview webview), leaving the SPA unhydrated. Dev-only. */
  allowedDevOrigins: ["localhost", "127.0.0.1"],

  /* ── TypeScript ── */
  typescript: {
    ignoreBuildErrors: false,
  },

  /* ── React ── */
  // ── A3 FIX: Enable React strict mode for better development warnings ──
  reactStrictMode: true,

  /* ── SPA Fallback — all non-API, non-static routes return the same HTML shell ──
     Note: Removed fallback rewrite to prevent interference with API routes.
     The SPA is a single-page app that loads on /, and the client-side router
     handles navigation. API routes are handled by their own route handlers. */

  /* ── Uploads — serve files from the stable UPLOADS_DIR (outside the build) ──
     Uploaded files are stored in <repo>/data/uploads (or $UPLOADS_DIR) instead of
     public/uploads, so rebuilds never wipe them. The DB keeps the old
     /uploads/<name> URLs, so this rewrite maps them to the streaming route. */
  rewrites: async () => [
    {
      source: '/uploads/:path*',
      destination: '/api/uploads/:path*',
    },
  ],

  /* ── Security headers — now handled by middleware.ts (Edge Runtime) ──
     CSP, CORS, CSRF, and other security headers are set in middleware
     to ensure they apply consistently to all API routes with proper
     Edge Runtime compatibility. The next.config.ts headers() function
     is kept as a fallback for non-API routes only.
     NOTE: X-Frame-Options / frame-ancestors intentionally REMOVED —
     this app is local-only and the preview panel embeds it in an
     iframe; DENY would blank the preview. */
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-XSS-Protection', value: '0' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    },
  ],

  /* ── Package Import Optimization ──
     Enables tree-shaking for barrel-import packages.
     Instead of bundling the entire package, Next.js only
     includes the specific exports actually used. */
  experimental: {
    optimizePackageImports: [
      'framer-motion',     // ~30KB gzip — used in 29 files
      'lucide-react',      // tree-shakeable icons — used in many files
      'recharts',          // ~70KB gzip — used in dashboard
      'date-fns',          // date utility — used across app
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-popover',
      '@radix-ui/react-select',
      '@radix-ui/react-tabs',
      '@radix-ui/react-accordion',
    ],
  },

  /* ── Dev watcher: ignore high-churn non-source paths ──
     The SQLite DB (db/custom.db) is written on almost every API call and
     runtime logs churn constantly — without this, webpack's watcher reacts to
     them, broadcasting "Fast Refresh rebuilding" to the browser and, when the
     update can't be applied to the module graph, forcing a FULL page reload.
     Dev-only; ignored in production builds. */
  webpack: (config, { dev }) => {
    if (dev) {
      const prev = config.watchOptions?.ignored;
      // webpack schema: an ARRAY of ignored patterns must be all non-empty
      // strings (Next's default RegExp entries break the array variant), so
      // keep only string entries and re-add the core excludes explicitly
      const prevList = Array.isArray(prev)
        ? prev.filter((x: unknown): x is string => typeof x === 'string' && x.length > 0)
        : typeof prev === 'string' && prev ? [prev] : [];
      config.watchOptions = {
        ...config.watchOptions,
        ignored: [
          ...prevList,
          '**/.git/**',
          '**/node_modules/**',
          '**/.next/**',
          '**/db/**',
          '**/tool-results/**',
          '**/*.log',
          '**/data/**',
          '**/backups/**',
        ],
      };
    }
    return config;
  },
};

export default nextConfig;
