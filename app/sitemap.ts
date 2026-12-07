import type { MetadataRoute } from 'next';
export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_STORE_URL || 'http://localhost:3000').replace(/\/+$/, '');
  return ['', '/orders', '/legal/terms', '/legal/privacy', '/legal/refund'].map(p => ({ url: `${base}${p}`, changeFrequency: p === '' ? 'weekly' : 'yearly', priority: p === '' ? 1 : 0.4 }));
}
