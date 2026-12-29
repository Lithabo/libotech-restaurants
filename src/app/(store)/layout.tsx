import { hasAbout } from '@/components/about';
import { StoreFrame } from '@/components/store-frame';
import { currentCustomer } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { loadMenu } from '@/lib/menu';
import { openState } from '@/lib/shop';
import { getTenant } from '@/lib/tenant';

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const t = await getTenant();
  const [menu, customer, now] = await Promise.all([loadMenu(t.id), currentCustomer(), withTenant(t.id, async (tx) => ({ ...(await openState(tx, t)), zones: await tx.deliveryZone.findMany({ orderBy: { feeCents: 'asc' } }), shots: await tx.person.count() }))]);
  return <StoreFrame t={t} menu={menu} now={now} fee={t.deliveryEnabled ? now.zones[0]?.feeCents ?? null : null} about={hasAbout(t, now.shots)} signedIn={!!customer}>{children}</StoreFrame>;
}
