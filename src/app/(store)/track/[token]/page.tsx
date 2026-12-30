import { TrackOrder } from '@/components/track';
import { getTenant } from '@/lib/tenant';

export const metadata = { title: 'Track your order', robots: { index: false } };

export default async function Track({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ reference?: string }> }) {
  return <TrackOrder t={await getTenant()} token={(await params).token} reference={(await searchParams).reference} />;
}
