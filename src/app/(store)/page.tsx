import { PhoneDocket, SideDocket } from '@/components/docket';
import { Cravings, Special } from '@/components/front';
import { Hero } from '@/components/hero';
import { MenuList } from '@/components/menu-list';
import { Rewards } from '@/components/rewards';
import { Visit } from '@/components/visit';
import { currentCustomer } from '@/lib/auth';
import { rand } from '@/lib/format';
import { loadMenu } from '@/lib/menu';
import { withTenant } from '@/lib/db';
import { favourites } from '@/lib/favourites';
import { openState } from '@/lib/shop';
import { getTenant } from '@/lib/tenant';

const icons = {
  bike: 'M8 24a4 4 0 1 0 0 .1M28 24a4 4 0 1 0 0 .1M8 24h9l5-11h-5M22 13l4 11M6 14h8v6H6z',
  bag: 'M8 12h18l2 17H6zM12 12V9a5 5 0 0 1 10 0v3',
  star: 'M17 5l3.700 7.600 8.300 1.200-6 5.900 1.400 8.300L17 24l-7.400 4 1.400-8.300-6-5.900 8.300-1.200z',
  card: 'M4 9h26v17H4zM4 15h26M9 21h6',
};

export default async function Home() {
  const t = await getTenant();
  const [menu, customer, x] = await Promise.all([
    loadMenu(t.id), currentCustomer(),
    withTenant(t.id, async (tx) => ({ now: await openState(tx, t), zones: await tx.deliveryZone.findMany({ orderBy: { feeCents: 'asc' } }), top: await favourites(tx) })),
  ]);
  const zone = x.zones[0];
  const docket = { delivery: t.deliveryEnabled, collection: t.collectionEnabled, fromFee: zone?.feeCents ?? null, openText: x.now.text, canOrder: !t.paused };
  const special = menu.flatMap((c) => c.items).find((m) => m.id === t.promoItemId);
  const facts: [keyof typeof icons, string, string][] = [
    ...(t.deliveryEnabled && zone ? [['bike', `Delivery from ${rand(zone.feeCents)}`, `About ${t.prepMinutes + zone.minutes} minutes`] as const] : []),
    ...(t.collectionEnabled ? [['bag', 'Free collection', `Ready in ${t.prepMinutes} minutes`] as const] : []),
    ...(t.pointValueCents ? [['star', 'Points on every order', `${t.pointValueCents}% back on meals`] as const] : []),
    ['card', 'Pay safely online', 'Through Paystack'],
  ].map((f) => [...f] as [keyof typeof icons, string, string]);
  return (
    <>
      <Hero t={t} />
      <div className="text-ink"><ul className="mx-auto grid max-w-[1440px] grid-cols-2 gap-x-4 gap-y-6 px-5 pt-9 pb-2 sm:px-8 lg:grid-cols-4 lg:px-12">
        {facts.map(([icon, a, b]) => <li key={a} className="flex items-start gap-3 max-sm:flex-col max-sm:gap-1.5 sm:items-center"><svg width="52" height="52" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinejoin="round" strokeLinecap="round" aria-hidden className="shrink-0 rounded-full bg-soft p-3 text-hot"><path d={icons[icon]} /></svg><div><p className="text-[17px] leading-tight font-bold">{a}</p><p className="text-muted">{b}</p></div></li>)}
      </ul></div>
      {menu.length > 1 && <Cravings menu={menu} />}
      {special && <Special item={special} title={t.promoTitle} text={t.promoText} imageId={t.promoImageId} />}
      <div className="mx-auto flex max-w-[1440px] items-start pt-12 lg:gap-6 lg:pt-16 lg:pl-12">
        <div className="min-w-0 flex-1"><MenuList menu={menu} favourites={x.top} /></div>
        <SideDocket {...docket} />
        <PhoneDocket {...docket} />
      </div>
      {t.pointValueCents > 0 && <Rewards t={t} signedIn={!!customer} />}
      <Visit t={t} week={x.now.hours} zones={x.zones} />
    </>
  );
}
