/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // App Router marketing site — fully static (SSG) where possible.
  // Server-rendered route handlers and the audit form API stay dynamic.
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
    ],
  },
  // SEO: permanent redirects for legacy /api/fake-audit paths if needed.
  redirects: async () => [],
};

module.exports = nextConfig;