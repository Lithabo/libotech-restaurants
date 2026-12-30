import { siteUrl } from '@/lib/tenant';

export async function GET() {
  if (process.env.TEST_SITE === '1') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'Content-Type': 'text/plain' } });
  return new Response(`User-agent: *\nDisallow: /control\nSitemap: ${await siteUrl()}/sitemap.xml\n`, { headers: { 'Content-Type': 'text/plain' } });
}
