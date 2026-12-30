import { ShortBreak } from '@/components/short-break';
import { StoreHome } from '@/components/store-home';
import { currentCustomer } from '@/lib/auth';
import { isStopped } from '@/lib/billing';
import { withTenant } from '@/lib/db';
import { favourites } from '@/lib/favourites';
import { aboutShots } from '@/lib/people';
import { loadMenu } from '@/lib/menu';
import { openState } from '@/lib/shop';
import { canSignIn, getTenant } from '@/lib/tenant';

export default async function Home() {
  const t = await getTenant();
  if (isStopped(t)) return <ShortBreak t={t} />;
  const [menu, customer, x] = await Promise.all([
    loadMenu(t.id), currentCustomer(),
    withTenant(t.id, async (tx) => ({ now: await openState(tx, t), zones: await tx.deliveryZone.findMany({ orderBy: { feeCents: 'asc' } }), shots: await aboutShots(tx), top: await favourites(tx) })),
  ]);
  return <StoreHome t={t} menu={menu} signedIn={!!customer} accounts={canSignIn()} {...x} />;
}
