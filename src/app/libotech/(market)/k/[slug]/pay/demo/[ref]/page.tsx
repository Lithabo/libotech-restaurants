import { marketPay } from '@/app/libotech/market-actions';
import { PracticePay } from '@/components/practice-pay';
import { anyKitchen } from '@/lib/market';

export const metadata = { title: 'Practice payment', robots: { index: false } };

export default async function Pay({ params, searchParams }: { params: Promise<{ slug: string; ref: string }>; searchParams: Promise<{ declined?: string }> }) {
  const { slug, ref } = await params, t = await anyKitchen(slug);
  return <PracticePay t={t} reference={ref} declined={!!(await searchParams).declined} pay={marketPay.bind(null, t.slug)} />;
}
