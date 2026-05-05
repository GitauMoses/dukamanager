import withPWAInit from "@ducanh2912/next-pwa";

const withPWA = withPWAInit({
  dest: "public",
  cacheOnFrontEndNav: false,           // never cache page navigations
  aggressiveFrontEndNavCaching: false, // was the main culprit
  reloadOnOnline: false,
  disable: process.env.NODE_ENV === "development",
  workboxOptions: {
    disableDevLogs: true,
    runtimeCaching: [
      // Only cache static fonts — never cache API data or pages
      {
        urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
        handler: "CacheFirst",
        options: {
          cacheName: "google-fonts",
          expiration: { maxEntries: 20, maxAgeSeconds: 365 * 24 * 60 * 60 },
        },
      },
    ],
  },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    instrumentationHook: true,
    // Set client-side router cache TTL to 0 — every navigation re-fetches from server
    staleTimes: {
      dynamic: 0,
      static: 0,
    },
  },
  eslint: { ignoreDuringBuilds: true },
  reactStrictMode: true,
};

export default withPWA(nextConfig);
