import { TrackOrder } from '@/components/track';
import { anyKitchen } from '@/lib/market';

export const metadata = { title: 'Track your order', robots: { index: false } };

export default async function Track({ params, searchParams }: { params: Promise<{ slug: string; token: string }>; searchParams: Promise<{ reference?: string }> }) {
  const { slug, token } = await params;
  return <TrackOrder market t={await anyKitchen(slug)} token={token} reference={(await searchParams).reference} />;
}
