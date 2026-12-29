import { StoreHome } from '@/components/store-home';
import { currentCustomer } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { favourites } from '@/lib/favourites';
import { loadMenu } from '@/lib/menu';
import { openState } from '@/lib/shop';
import { getTenant } from '@/lib/tenant';

export default async function Home() {
  const t = await getTenant();
  const [menu, customer, x] = await Promise.all([
    loadMenu(t.id), currentCustomer(),
    withTenant(t.id, async (tx) => ({ now: await openState(tx, t), zones: await tx.deliveryZone.findMany({ orderBy: { feeCents: 'asc' } }), top: await favourites(tx) })),
  ]);
  return <StoreHome t={t} menu={menu} signedIn={!!customer} {...x} />;
}
