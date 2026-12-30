import { demoPay } from '@/app/(store)/actions';
import { PracticePay } from '@/components/practice-pay';
import { getTenant } from '@/lib/tenant';

export const metadata = { title: 'Practice payment' };

export default async function DemoPay({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ declined?: string }> }) {
  return <PracticePay t={await getTenant()} reference={(await params).ref} declined={!!(await searchParams).declined} pay={demoPay} />;
}
