import { useEffect } from 'react';
import { Board } from '@/app/admin/(desk)/board';
import { PeopleView } from '@/app/admin/(desk)/people/view';
import { StockView } from '@/app/admin/(desk)/stock/view';
import { PinPad, Till } from '@/app/admin/(desk)/till/till';
import { CheckoutForm } from '@/app/(store)/checkout/form';
import { ClearCart } from '@/app/(store)/track/[token]/clear';
import { AdminNav, PauseButton } from '@/components/admin';
import { Reveal } from '@/components/motion';
import { StoreFrame } from '@/components/store-frame';
import { StoreHome } from '@/components/store-home';
import { firstWords, heroPhoto, sampleFor, samples } from '@/lib/samples';
import type { Tenant } from '@/lib/tenant';
import { liveMenu, makes, s, stockOf, zones, type Client, type Placed } from './store';

const tabs: [string, string][] = [['shop', 'Website'], ['board', 'Kitchen orders'], ['till', 'Till'], ['stock', 'Stock'], ['people', 'People']];
export const clientViews = [...tabs.map(([v]) => v), 'checkout', 'track'];
const hours = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opens: 600, closes: 1260, closed: false }));

/** The practice shop as the real screens expect it. */
function tenant(c: Client): Tenant {
  const k = sampleFor(c.kind), menu = samples[k], [heroTitle, heroText] = firstWords(c.kind, c.look), hero = heroPhoto(c.kind, c.look);
  return {
    id: 'client', slug: `preview-${c.name}`, name: c.name, theme: c.look, heroTitle, heroText, heroImageId: hero && `${hero}.webp`, logoImageId: c.logo || null,
    promoTitle: menu.special, promoText: menu.specialText, promoImageId: `${menu.specialPhoto}.webp`, promoItemId: menu.special, aboutText: '', aboutImageId: null, whatsapp: '', instagram: '', wordmarkImageId: null, menuNote: '', cateringEnabled: false, cateringText: '', cateringImageId: null, lat: null, lng: null, freeMealEvery: 0, freeMealMaxCents: 10000, freeMealFrom: null, address: c.address, phone: c.phone, email: '', vatNumber: null, vatRateBp: 1500, paused: s.paused,
    deliveryEnabled: true, collectionEnabled: true, payAtCounter: true, payAtDoor: true, prepMinutes: 20, minOrderCents: 0, pointValueCents: 5, nextOrder: 1, createdAt: new Date(), state: 'ACTIVE', listed: true, plan: 'one', kind: c.kind, trialEndsAt: null, groupId: null,
  };
}

const headline = { RECEIVED: 'The kitchen has your order', ACCEPTED: 'Your food is being made', READY: 'Your order is ready', ON_THE_ROAD: 'Your driver is on the way', COMPLETED: 'Done. Enjoy it hot', DECLINED: 'Sorry, the kitchen could not make this order' };
function Track({ o }: { o: Placed }) {
  const steps = [['RECEIVED', 'Order received'], ['ACCEPTED', 'Accepted and cooking'], ['READY', o.type === 'DELIVERY' ? 'Packed and ready' : 'Ready to collect'], ...(o.type === 'DELIVERY' ? [['ON_THE_ROAD', 'Out for delivery']] : []), ['COMPLETED', o.type === 'DELIVERY' ? 'Delivered' : 'Collected']] as [string, string][];
  const at = steps.findIndex(([x]) => x === o.status);
  return (
    <div className="mx-auto max-w-lg px-4 pt-8 pb-16 lg:pt-12"><ClearCart />
      <article className="slip flex flex-col gap-4 px-6 py-6">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2"><div><h1 className="title tab-nums text-4xl whitespace-nowrap">No. {o.number}</h1><p className="pt-2 text-lg">{o.type === 'DELIVERY' ? `Delivery to ${o.to}` : 'Collection'}</p></div><p className="shrink-0 rounded-full bg-[#cfe8d6] px-4 py-1.5 font-bold text-[#0e4b3a]">Practice, no money moved</p></div>
        <p role="status" className="text-2xl leading-tight font-extrabold">{headline[o.status]}</p>
        {at >= 0 && <ol className="text-lg">{steps.map(([x, label], i) => <li key={x} aria-current={i === at ? 'step' : undefined} className={`grid min-h-12 grid-cols-[32px_minmax(0,1fr)_auto] items-center border-t border-line ${i === at ? 'font-extrabold' : ''} ${i > at ? 'text-muted' : ''}`}><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden><path d={i < at || o.status === 'COMPLETED' ? 'M3 10l5 5L17 5' : i === at ? 'M4 10h12' : 'M10 10h.01'} fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></svg><span>{label}</span><span className="tab-nums">{o.times[x] ?? ''}</span></li>)}</ol>}
        <div className="tab-nums flex flex-col gap-1.5 border-t border-line pt-4 text-lg">{o.lines.map((l) => <div key={l.text} className="flex justify-between gap-4"><span>{l.text}</span><span>{l.price}</span></div>)}<div className="flex justify-between pt-1 text-2xl font-bold"><span>Total</span><span>{o.total}</span></div></div>
      </article>
      <a href="#board" className="btn btn-main mt-6 min-h-14 w-full text-lg">See this order in the kitchen</a>
      <p className="pt-3 text-center text-muted">Move it along there, then come back here to see what your customer sees.</p>
    </div>
  );
}

export function ClientViews({ at }: { at: string }) {
  const c = s.client!, t = tenant(c), menu = liveMenu();
  useEffect(() => { document.title = `${c.name}, preview by LiboTech`; }, [c.name]);
  useEffect(() => { if (at === 'shop' && s.jump) { const to = s.jump; s.jump = ''; requestAnimationFrame(() => document.getElementById(to)?.scrollIntoView()); } }, [at]);
  const shop = ['shop', 'checkout', 'track'].includes(at);
  const now = { open: !s.paused, short: s.paused ? 'Orders are paused' : 'Open until 21:00', text: s.paused ? 'The kitchen has paused orders for now.' : 'Open now, until 21:00.', hours };
  const times = (lead: number) => ['Today', 'Tomorrow'].flatMap((day, d) => [11, 12, 13, 17, 18, 19].map((h) => ({ iso: `${d}-${h}-${lead}`, day, time: `${h}:30` })));
  return (
    <>
      <div className="bg-[#17110f] text-white"><div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 font-body sm:px-8">
        <p className="text-[15px] font-semibold">Preview. Sample menu, practice orders.</p>
        <nav aria-label="Preview screens" className="-mx-2 flex max-w-full gap-1 overflow-x-auto [scrollbar-width:none]">{tabs.map(([id, name]) => { const on = id === at || (id === 'shop' && shop); return <a key={id} href={`#${id}`} aria-current={on ? 'page' : undefined} className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-4 font-semibold ${on ? 'bg-[#fcd95b] text-[#0f2620]' : 'hover:bg-white/10'}`}>{name}{id === 'board' && s.orders.some((o) => o.status === 'RECEIVED') && <span className="ml-2 grid min-w-6 place-items-center rounded-full bg-[#c43c1b] px-1.5 text-sm leading-6 text-white">{s.orders.filter((o) => o.status === 'RECEIVED').length}</span>}</a>; })}</nav>
      </div></div>
      {shop ? <div data-theme={c.look} className="min-h-dvh bg-page font-body text-ink"><StoreFrame t={t} menu={menu} now={now} fee={zones[0]!.feeCents} about={false} signedIn={false} accounts>
        {at === 'checkout' ? <CheckoutForm shop={{ online: true, payAtCounter: true, payAtDoor: true, paused: s.paused, delivery: true, collection: true, address: t.address, prep: t.prepMinutes, pointValueCents: 5, freeMealMaxCents: 10000, rewards: true, whatsapp: true, vatRateBp: 1500, minOrderCents: 0, vat: false, openNow: true }} zones={zones.map((z) => ({ ...z, times: times(z.minutes) }))} collectTimes={times(0)} me={null} />
          : at === 'track' && s.placed ? <Track o={s.placed} />
          : <StoreHome t={t} menu={menu} now={now} zones={zones.map((z) => ({ ...z, lat: null, lng: null }))} top={[menu[0]!.items[0]!.id, samples[sampleFor(c.kind)].special]} shots={[]} signedIn={false} accounts />}
      </StoreFrame><Reveal /></div>
      : <div data-theme="desk" data-brand={c.look} className="desk min-h-dvh font-body text-ink">
        <header className="site-header desk-bar xl:!top-[72px]"><a href="#board" className="desk-name title"><span aria-hidden className="desk-mark">{c.name[0]}</span><span>{c.name}</span></a><AdminNav links={[['/admin', 'Orders'], ['/admin/till', 'Till'], ['/admin/stock', 'Stock'], ['/admin/people', 'People']]} /><div className="desk-acts"><PauseButton paused={s.paused} /></div></header>
        <div className="desk-sheet"><main className="mx-auto max-w-[1500px] px-4 pt-6 pb-16 sm:px-8 xl:pt-9">
          {at === 'till' && <><p className="mb-5 rounded-[20px] bg-[#fcd95b] px-5 py-3 font-semibold">Practice PIN for Lindiwe: 2580. Type any amount for the cash in the drawer.</p>{s.shift ? <Till key={s.shift.who} menu={menu} cashier={s.shift.who} /> : <PinPad people={s.people.filter((p) => p.pin && p.active)} />}</>}
          {at === 'board' && <Board orders={s.orders} canDecline />}
          {at === 'stock' && <StockView boss stock={s.stock.map((x) => ({ ...x, meals: s.recipe.filter((r) => r.item === x.id).length }))} recipes={s.menu.flatMap((x) => x.items).map((m) => ({ id: m.id, name: m.name, canMake: makes(m.id), uses: s.recipe.filter((r) => r.meal === m.id).map((r) => ({ id: r.id, name: r.item, qty: r.qty, unit: stockOf(r.item).unit })) }))} />}
          {at === 'people' && <PeopleView people={s.people} />}
        </main></div>
      </div>}
    </>
  );
}
