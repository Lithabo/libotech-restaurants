import { PhoneDocket, SideDocket } from '@/components/docket';
import { Hero } from '@/components/hero';
import { MenuList } from '@/components/menu-list';
import { clock } from '@/lib/format';
import { openUntil } from '@/lib/hours';
import { loadMenu } from '@/lib/menu';
import { withTenant } from '@/lib/db';
import { getTenant } from '@/lib/tenant';

export default async function Home() {
  const t = await getTenant();
  const [menu, extra] = await Promise.all([
    loadMenu(t.id),
    withTenant(t.id, async (tx) => ({ hours: await tx.openingHours.findMany(), special: await tx.specialHours.findMany(), fee: await tx.deliveryZone.aggregate({ _min: { feeCents: true } }) })),
  ]);
  const until = openUntil(new Date(), extra.hours, extra.special);
  const openText = t.paused ? 'The kitchen has paused orders for now.' : until ? `Open now, until ${clock(until)}.` : 'Closed now. You can order for later.';
  const docket = { delivery: t.deliveryEnabled, collection: t.collectionEnabled, fromFee: extra.fee._min.feeCents, openText, canOrder: !t.paused };
  return (
    <div className="flex items-start">
      <div className="min-w-0 flex-1"><Hero t={t} /><MenuList menu={menu} /></div>
      <SideDocket {...docket} />
      <PhoneDocket {...docket} />
    </div>
  );
}
