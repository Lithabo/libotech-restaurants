import { PhoneDocket, SideDocket } from '@/components/docket';
import { Hero } from '@/components/hero';
import { MenuList } from '@/components/menu-list';
import { Visit } from '@/components/visit';
import { clock, rand } from '@/lib/format';
import { openUntil } from '@/lib/hours';
import { loadMenu } from '@/lib/menu';
import { withTenant } from '@/lib/db';
import { favourites } from '@/lib/favourites';
import { getTenant } from '@/lib/tenant';

export default async function Home() {
  const t = await getTenant();
  const [menu, x] = await Promise.all([
    loadMenu(t.id),
    withTenant(t.id, async (tx) => ({ hours: await tx.openingHours.findMany(), special: await tx.specialHours.findMany(), zones: await tx.deliveryZone.findMany({ orderBy: { feeCents: 'asc' } }), top: await favourites(tx) })),
  ]);
  const until = openUntil(new Date(), x.hours, x.special);
  const end = until && (clock(until) === '00:00' ? 'midnight' : clock(until));
  const zone = x.zones[0];
  const openText = t.paused ? 'The kitchen has paused orders for now.' : until ? `Open now, until ${end}.` : 'Closed now. You can order for later.';
  const docket = { delivery: t.deliveryEnabled, collection: t.collectionEnabled, fromFee: zone?.feeCents ?? null, openText, canOrder: !t.paused };
  const facts = [
    t.paused ? ['Orders are paused', 'Back soon'] : until ? ['Open now', `Until ${end}`] : ['Closed now', 'Order for later'],
    ...(t.deliveryEnabled && zone ? [[`Delivery from ${rand(zone.feeCents)}`, `About ${t.prepMinutes + zone.minutes} minutes`]] : []),
    ...(t.collectionEnabled ? [['Free collection', `Ready in about ${t.prepMinutes} minutes`]] : []),
    ...(t.pointValueCents ? [['Points on every order', `${t.pointValueCents}% back on meals`]] : []),
  ];
  return (
    <>
      <Hero t={t} />
      <dl className="mx-auto grid max-w-[1360px] grid-cols-2 gap-x-6 gap-y-5 px-5 py-7 sm:px-8 lg:grid-cols-4 lg:px-12">
        {facts.map(([a, b]) => <div key={a}><dt className="font-bold">{a}</dt><dd className="text-muted">{b}</dd></div>)}
      </dl>
      <div className="border-t border-line">
      <div className="mx-auto flex max-w-[1360px] items-start lg:gap-6 lg:pl-12">
        <div className="min-w-0 flex-1"><MenuList menu={menu} favourites={x.top} /></div>
        <SideDocket {...docket} />
        <PhoneDocket {...docket} />
      </div>
      </div>
      <Visit t={t} week={x.hours} zones={x.zones} />
    </>
  );
}
