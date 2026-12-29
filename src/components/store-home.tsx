import { About } from './about';
import { PhoneDocket, SideDocket } from './docket';
import { Catering } from './catering';
import { Usual } from './usual';
import { Cravings, Special } from './front';
import { Hero } from './hero';
import { MenuList } from './menu-list';
import { Rewards } from './rewards';
import { Chat } from './social';
import { Visit } from './visit';
import { rand } from '@/lib/format';
import type { Hours } from '@/lib/hours';
import { hasCatering, onWhatsapp } from '@/lib/shop';
import { whatsapp } from '@/lib/social';
import type { Shot } from '@/lib/people';
import type { Menu } from '@/lib/menu';
import type { Tenant } from '@/lib/tenant';

const icons = {
  bike: 'M8 24a4 4 0 1 0 0 .1M28 24a4 4 0 1 0 0 .1M8 24h9l5-11h-5M22 13l4 11M6 14h8v6H6z',
  bag: 'M8 12h18l2 17H6zM12 12V9a5 5 0 0 1 10 0v3',
  star: 'M17 5l3.700 7.600 8.300 1.200-6 5.900 1.400 8.300L17 24l-7.400 4 1.400-8.300-6-5.900 8.300-1.200z',
  pin: 'M17 30c6-7 9-11 9-15a9 9 0 1 0-18 0c0 4 3 8 9 15zM17 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  phone: 'M10 5l5 6-3 4c1 3 4 6 7 7l4-3 6 5c-1 4-4 6-7 5C14 27 7 20 5 12c-1-3 1-6 5-7z',
  card: 'M4 9h26v17H4zM4 15h26M9 21h6',
};

type Zone = { id: string; name: string; feeCents: number; minutes: number; lat: number | null; lng: number | null };
/** The front page of a kitchen's ordering website. */
export function StoreHome({ t, menu, now, zones, top, shots, signedIn, accounts }: { t: Tenant; menu: Menu; now: { text: string; hours: Hours[] }; zones: Zone[]; top: string[]; shots: Shot[]; signedIn: boolean; accounts: boolean }) {
  const zone = zones[0];
  const docket = { delivery: t.deliveryEnabled, collection: t.collectionEnabled, fromFee: zone?.feeCents ?? null, openText: now.text, canOrder: !t.paused };
  const special = menu.flatMap((c) => c.items).find((m) => m.id === t.promoItemId);
  const chat = onWhatsapp(t);
  const [road, ...town] = t.address.split(', ');
  const facts: [keyof typeof icons, string, string][] = (chat ? [
    ['bag', 'Order on WhatsApp', t.whatsapp], ...(t.phone ? [['phone', 'Call the kitchen', t.phone] as const] : []), ...(t.deliveryEnabled && zone ? [['bike', 'We deliver', zones.map((z) => z.name).join(', ')] as const] : t.collectionEnabled ? [['star', 'Collect it hot', 'Straight off the fire'] as const] : []), ['pin', road!, town.join(', ')],
  ] : [
    ...(t.deliveryEnabled && zone ? [['bike', `Delivery from ${rand(zone.feeCents)}`, `About ${t.prepMinutes + zone.minutes} minutes`] as const] : []),
    ...(t.collectionEnabled ? [['bag', 'Free collection', `Ready in ${t.prepMinutes} minutes`] as const] : []),
    ...(t.pointValueCents && accounts ? [['star', 'Points on every order', `${t.pointValueCents}% back on meals`] as const] : []),
    ['card', 'Pay safely online', 'Through Paystack'],
  ]).map((f) => [...f] as [keyof typeof icons, string, string]);
  return (
    <>
      <Hero t={t} />
      <div className="text-ink"><ul className="mx-auto grid max-w-[1440px] grid-cols-2 gap-x-4 gap-y-6 px-5 pt-9 pb-2 sm:px-8 lg:grid-cols-4 lg:px-12">
        {facts.map(([icon, a, b]) => <li key={a} className="flex items-start gap-3 max-sm:flex-col max-sm:gap-1.5 sm:items-center"><svg width="52" height="52" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinejoin="round" strokeLinecap="round" aria-hidden className="shrink-0 rounded-full bg-soft p-3 text-hot"><path d={icons[icon]} /></svg><div><p className="text-[17px] leading-tight font-bold">{a}</p><p className="text-muted">{b}</p></div></li>)}
      </ul></div>
      {menu.length > 1 && <Cravings menu={menu} />}
      {special && <Special item={special} chat={chat ? t : null} title={t.promoTitle} text={t.promoText} imageId={t.promoImageId} />}
      <div className="mx-auto flex max-w-[1440px] items-start pt-12 lg:gap-6 lg:pt-16 lg:pl-12">
        <div className={`min-w-0 flex-1 ${chat ? 'lg:pr-12' : ''}`}>
          {(chat || t.menuNote) && <div className="mx-5 mb-9 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-[22px] bg-soft p-5 sm:mx-8 sm:px-7 lg:mx-0">
            <div className="max-w-[62ch] text-lg">{chat && <p className="font-bold">Online ordering opens soon. For now, order on WhatsApp.</p>}{t.menuNote && <p>{t.menuNote}</p>}</div>
            {chat && <a href={whatsapp(t.whatsapp, `Hi ${t.name}, I would like to order.`)} target="_blank" rel="noreferrer" className="btn btn-main"><Chat />Order on WhatsApp</a>}
          </div>}
          {!chat && <Usual />}
          <MenuList menu={menu} favourites={top} chat={chat ? t : null} />
        </div>
        {!chat && <><SideDocket {...docket} /><PhoneDocket {...docket} /></>}
      </div>
      {accounts && (t.pointValueCents > 0 || t.freeMealEvery > 1) && <Rewards t={t} signedIn={signedIn} />}
      {hasCatering(t) && <Catering t={t} />}
      <About t={t} shots={shots} />
      <Visit t={t} week={now.hours} zones={zones} />
    </>
  );
}
