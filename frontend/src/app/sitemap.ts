import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://auditcompliance.cloud';
  const now = new Date().toISOString();

  const routes = ['', '/pricing', '/evidence-gallery', '/status', '/docs', '/docs/getting-started', '/contact', '/login'];

  return routes.map((path) => ({
    url: `${base}${path}`,
    lastModified: now,
    changeFrequency: path === '' ? 'weekly' : 'monthly',
    priority: path === '' ? 1 : path === '/pricing' ? 0.9 : 0.7,
  }));
}