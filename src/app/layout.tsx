import { Reveal } from '@/components/motion';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/hanken-grotesk/index.css';
import '@fontsource/bowlby-one/latin-400.css';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import { findTenant, siteUrl } from '@/lib/tenant';
import { platformHost } from '@/lib/platform';
import { headers } from 'next/headers';

const onPlatform = async () => process.env.TEST_SITE === '1' || ((await headers()).get('host') ?? '').split(':')[0]!.toLowerCase() === platformHost();

export async function generateMetadata(): Promise<Metadata> {
  const t = await findTenant();
  // The picture people see when the link is shared, for example on WhatsApp.
  const share = t?.heroImageId ? [{ url: `/media/${t.heroImageId}?share`, width: 1200, height: 630 }] : [];
  return t ? { metadataBase: new URL(await siteUrl()), title: { default: `${t.name}: ${t.state === 'ACTIVE' ? 'order online' : 'menu and directions'}`, template: `%s, ${t.name}` }, description: t.heroText, openGraph: { title: t.name, description: t.heroText, siteName: t.name, locale: 'en_ZA', type: 'website', images: share } } : { title: (await onPlatform()) ? 'Takeaway Pro' : 'Restaurant not found' };
}

export async function generateViewport(): Promise<Viewport> {
  const t = await findTenant();
  return { width: 'device-width', initialScale: 1, themeColor: t?.theme === 'wall' ? '#0b1e52' : t?.theme === 'crisp' ? '#2b0f0a' : t?.theme === 'flame' ? '#100e0c' : '#072a1f' };
}

export default async function Root({ children }: { children: React.ReactNode }) {
  const t = await findTenant();
  return (
    <html lang="en-ZA" data-theme={t?.theme ?? ((await onPlatform()) ? 'platform' : 'docket')} data-scroll-behavior="smooth">
      <body>{children}<Reveal /></body>
    </html>
  );
}
