import { marketKitchens } from '@/lib/market';
import { siteUrl } from '@/lib/tenant';

export async function GET() {
  const site = await siteUrl(), pages = ['', '/search', '/sell', '/start', '/privacy', ...(await marketKitchens()).map((k) => `/k/${k.slug}`)];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((p) => `<url><loc>${site}${p}</loc></url>`).join('')}</urlset>`, { headers: { 'Content-Type': 'application/xml' } });
}
