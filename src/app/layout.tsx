import { Reveal } from '@/components/motion';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/hanken-grotesk/index.css';
import '@fontsource/bowlby-one/latin-400.css';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import { findTenant } from '@/lib/tenant';
import { platformHost } from '@/lib/platform';
import { headers } from 'next/headers';

const onPlatform = async () => ((await headers()).get('host') ?? '').split(':')[0]!.toLowerCase() === platformHost();

export async function generateMetadata(): Promise<Metadata> {
  const t = await findTenant();
  return t ? { title: { default: `${t.name}: order online`, template: `%s, ${t.name}` }, description: t.heroText } : { title: (await onPlatform()) ? 'LiboTech Kitchens' : 'Restaurant not found' };
}

export async function generateViewport(): Promise<Viewport> {
  const t = await findTenant();
  return { width: 'device-width', initialScale: 1, themeColor: t?.theme === 'wall' ? '#0b1e52' : t?.theme === 'crisp' ? '#2b0f0a' : '#072a1f' };
}

export default async function Root({ children }: { children: React.ReactNode }) {
  const t = await findTenant();
  return (
    <html lang="en-ZA" data-theme={t?.theme ?? ((await onPlatform()) ? 'platform' : 'docket')} data-scroll-behavior="smooth">
      <body>{children}<Reveal /></body>
    </html>
  );
}
