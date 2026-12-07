import type { MetadataRoute } from 'next';
export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_STORE_URL || 'http://localhost:3000';
  return { rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/account', '/api/', '/checkout', '/login', '/reset', '/forgot'] }], sitemap: `${base}/sitemap.xml` };
}
