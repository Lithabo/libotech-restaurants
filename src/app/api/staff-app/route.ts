import { findTenant } from '@/lib/tenant';

/** Lets staff add their dashboard to a phone's home screen, which an iPhone needs before it shows alerts. */
export async function GET() {
  const t = await findTenant();
  if (!t) return new Response(null, { status: 404 });
  const icons = [...(t.logoImageId ? [{ src: `/media/${t.logoImageId}`, sizes: '192x192', type: 'image/webp' }] : []), { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }];
  return Response.json({ name: `${t.name} staff`, short_name: t.name, start_url: '/admin', scope: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#072a1f', icons }, { headers: { 'Content-Type': 'application/manifest+json' } });
}
