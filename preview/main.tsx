import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Board } from '@/app/admin/(desk)/board';
import { KitchensView } from '@/app/admin/(desk)/kitchens/view';
import { PeopleView } from '@/app/admin/(desk)/people/view';
import { StockView } from '@/app/admin/(desk)/stock/view';
import { PinPad, Till } from '@/app/admin/(desk)/till/till';
import { KitchenList } from '@/app/libotech/control/list';
import { Home } from '@/app/libotech/home';
import { StartForm } from '@/app/libotech/start/view';
import { Top } from '@/app/libotech/top';
import { ClientViews, clientViews } from './client';
import { dress, liveMenu, makes, s, stockOf, useStore, type Client } from './store';

const views: [string, string][] = [['home', 'Website'], ['start', 'Join form'], ['control', 'LiboTech control'], ['till', 'Till'], ['board', 'Kitchen board'], ['stock', 'Stock'], ['people', 'People'], ['kitchens', 'My kitchens']];
const help: Record<string, string> = {
  start: 'Fill this in with made-up details. The kitchen then waits for you in LiboTech control.', control: 'Only you see this. Approve a kitchen, change its plan or switch it off.', till: 'Practice PINs: Lindiwe 2580, Sibusiso 1470. Sell something, then open Kitchen board and Stock.',
  board: 'Orders from the counter and online land here. Tap the black button to move one along.', stock: 'Sell a meal on the till and these numbers drop.', people: 'Add a cashier with a PIN, then use that PIN on the till.', kitchens: 'One owner, several kitchens. Add one, then approve it in LiboTech control.',
};
/** A page made for one client says who it is for in window.CLIENT, and then shows only that client's screens. */
const own = (window as unknown as { CLIENT?: Client }).CLIENT;
if (own) dress(own);
const known = (h: string) => views.some(([v]) => v === h) || clientViews.includes(h);
const read = () => own ? (clientViews.includes(location.hash.slice(1)) && !['track'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'shop') : (views.some(([v]) => v === location.hash.slice(1)) ? location.hash.slice(1) : 'home');

function App() {
  useStore();
  const [at, setAt] = useState(read);
  useEffect(() => { const f = () => { const h = location.hash.slice(1); if (own ? clientViews.includes(h) : known(h)) { setAt(h); s.say = ''; window.scrollTo(0, 0); } }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  s.at = at;
  if (s.client) return <ClientViews at={at} />;
  const desk = ['till', 'board', 'stock', 'people', 'kitchens'].includes(at);
  return (
    <div data-theme={desk ? 'desk' : 'platform'} className="min-h-dvh bg-page font-body text-ink">
      <nav aria-label="Preview screens" className="flex gap-2 overflow-x-auto border-b border-line bg-surface px-4 py-2.5 sm:px-8">{views.map(([id, name]) => <a key={id} href={`#${id}`} aria-current={id === at ? 'page' : undefined} className={`btn min-h-11 shrink-0 px-4 py-1 ${id === at ? 'bg-ink text-surface' : 'btn-line'}`}>{name}</a>)}</nav>
      {help[at] && <p className="border-b border-line bg-[#fce58a] px-4 py-2.5 font-semibold sm:px-8">Preview with practice data. {s.say || help[at]}</p>}
      {at === 'home' && <Home />}
      {at === 'start' && <><Top /><main className="bg-soft px-5 pt-32 pb-10"><h1 className="shout mx-auto max-w-2xl pb-7 text-[clamp(38px,5vw,64px)]">Open your kitchen here</h1><div className="slip mx-auto max-w-2xl p-6 sm:p-9"><StartForm base="example.co.za" plan="one" /></div></main></>}
      {at === 'control' && <div data-theme="desk" className="bg-page px-4 py-6 sm:px-8"><KitchenList kitchens={s.all} /></div>}
      {desk && <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-8">
        {at === 'till' && (s.shift ? <Till key={s.shift.who} menu={liveMenu()} cashier={s.shift.who} /> : <PinPad people={s.people.filter((p) => p.pin && p.active)} />)}
        {at === 'board' && <Board orders={s.orders} canDecline />}
        {at === 'stock' && <StockView boss stock={s.stock.map((x) => ({ ...x, meals: s.recipe.filter((r) => r.item === x.id).length }))} recipes={s.menu.flatMap((c) => c.items).map((m) => ({ id: m.id, name: m.name, canMake: makes(m.id), uses: s.recipe.filter((r) => r.meal === m.id).map((r) => ({ id: r.id, name: r.item, qty: r.qty, unit: stockOf(r.item).unit })) }))} />}
        {at === 'people' && <PeopleView people={s.people} />}
        {at === 'kitchens' && <KitchensView kitchens={s.mine} base="example.co.za" />}
      </main>}
    </div>
  );
}
createRoot(document.getElementById('app')!).render(<App />);
