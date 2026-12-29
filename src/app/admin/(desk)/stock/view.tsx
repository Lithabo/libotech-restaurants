'use client';
import { useState } from 'react';
import { ActionForm } from '@/components/admin';
import { amount } from '@/lib/stock-format';
import { addStock, dropRecipe, dropStock, moveItem, saveRecipe } from '../../stock-actions';

export type StockRow = { id: string; name: string; unit: string; qty: number; lowAt: number; meals: number; last: string };
export type RecipeRow = { id: string; name: string; uses: { id: string; name: string; qty: number; unit: string }[]; canMake: number | null };
const big = (u: string) => (u === 'g' ? 'kg' : u === 'ml' ? 'litres' : 'number');

function Row({ s, boss }: { s: StockRow; boss: boolean }) {
  const [open, setOpen] = useState(false);
  const [what, setWhat] = useState('in');
  const low = s.qty <= s.lowAt;
  const full = Math.max(s.lowAt * 4, s.qty, 1);
  return (
    <li className="border-b border-line p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_110px_auto]">
        <div><p className="text-lg font-extrabold">{s.name}</p><p className="text-muted">{s.meals ? `Used in ${s.meals} ${s.meals === 1 ? 'meal' : 'meals'}` : 'Not linked to a meal yet'}</p></div>
        <div aria-hidden className="relative order-last col-span-2 h-2.5 rounded-full bg-soft md:order-none md:col-span-1"><span className={`absolute inset-y-0 left-0 rounded-full ${low ? 'bg-alert' : 'bg-action'}`} style={{ width: `${Math.max(0, Math.min(100, (s.qty / full) * 100))}%` }} />{s.lowAt > 0 && <span className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: `${(s.lowAt / full) * 100}%` }} />}</div>
        <p className="tab-nums text-right"><span className="text-xl font-extrabold">{amount(s.qty, s.unit)}</span>{low && <span className="block font-bold text-alert">{s.qty <= 0 ? 'Finished' : 'Low'}</span>}</p>
        <button aria-expanded={open} aria-label={`Update ${s.name}`} onClick={() => setOpen(!open)} className="btn btn-line col-start-2 min-h-11 justify-self-end md:col-auto">{open ? 'Close' : 'Update'}</button>
      </div>
      {open && (
        <div className="mt-4 flex flex-col gap-4 rounded-[18px] bg-soft p-5">
          <ActionForm action={moveItem.bind(null, s.id)} button="Save" reset>
            <div className="grid gap-4 sm:grid-cols-2"><label className="label">What happened?<select name="what" value={what} onChange={(e) => setWhat(e.target.value)} className="field"><option value="in">A delivery came in</option><option value="count">I counted what is here</option><option value="waste">Some was thrown away</option></select></label><label className="label">{what === 'count' ? 'Counted' : what === 'in' ? 'Received' : 'Thrown away'}, in {big(s.unit)}<input name="n" required inputMode="decimal" className="field" /></label></div>
          </ActionForm>
          {s.last && <p className="text-muted">Last change: {s.last}</p>}
          {boss && <button onClick={() => void dropStock(s.id)} className="min-h-11 self-start font-bold underline">Stop tracking {s.name}</button>}
        </div>
      )}
    </li>
  );
}

export function StockView({ stock, recipes, boss }: { stock: StockRow[]; recipes: RecipeRow[]; boss: boolean }) {
  const low = stock.filter((s) => s.qty <= s.lowAt);
  const [unit, setUnit] = useState('each');
  const [item, setItem] = useState(stock[0]?.id ?? '');
  const chosen = stock.find((s) => s.id === item) ?? stock[0];
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <div><h1 className="title text-4xl">{!stock.length ? 'Stock' : low.length ? `${low.length} ${low.length === 1 ? 'thing is' : 'things are'} running low` : 'Nothing is running low'}</h1>
        <p className="pt-2 text-lg">{low.length ? `Order ${low.map((s) => s.name.toLowerCase()).join(', ')}.` : 'Every sale takes its ingredients off this list. A meal shows as sold out when it can no longer be made.'}</p></div>
      {stock.length > 0 && <ul className="card card-list">{[...low, ...stock.filter((s) => s.qty > s.lowAt)].map((s) => <Row key={s.id} s={s} boss={boss} />)}</ul>}
      {boss && (
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <section className="flex flex-col gap-4 card p-6"><h2 className="text-2xl font-extrabold">Add an ingredient</h2>
            <ActionForm action={addStock} button="Add ingredient" reset>
              <label className="label">Name<input name="name" required maxLength={60} placeholder="Burger buns" className="field" /></label>
              <label className="label">Counted in<select name="unit" value={unit} onChange={(e) => setUnit(e.target.value)} className="field"><option value="each">Single items</option><option value="g">Kilograms</option><option value="ml">Litres</option></select></label>
              <div className="grid grid-cols-2 gap-4"><label className="label">In stock now{unit !== 'each' && `, ${big(unit)}`}<input name="qty" inputMode="decimal" className="field" /></label><label className="label">Warn me at{unit !== 'each' && `, ${big(unit)}`}<input name="low" inputMode="decimal" className="field" /></label></div>
            </ActionForm></section>
          <section className="flex flex-col gap-4 card p-6"><h2 className="text-2xl font-extrabold">What each meal uses</h2>
            {stock.length > 0 && recipes.length > 0 && <ActionForm action={saveRecipe} button="Save"><label className="label">Meal<select name="meal" className="field">{recipes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label><div className="grid grid-cols-2 gap-4"><label className="label">Ingredient<select name="item" value={chosen?.id} onChange={(e) => setItem(e.target.value)} className="field">{stock.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label className="label">{chosen?.unit === 'g' ? 'Grams' : chosen?.unit === 'ml' ? 'Millilitres' : 'How many'} in one meal<input name="n" required inputMode="decimal" className="field" /></label></div></ActionForm>}
            <ul>{recipes.map((r) => <li key={r.id} className="border-t border-line py-3"><p className="flex justify-between gap-4"><strong>{r.name}</strong>{r.canMake !== null && <span className={r.canMake < 10 ? 'font-bold text-alert' : ''}>Enough for {r.canMake}</span>}</p>
              {r.uses.length ? <ul className="flex flex-wrap gap-2 pt-2">{r.uses.map((u) => <li key={u.id} className="flex items-center gap-1 rounded-ui bg-soft pl-3">{amount(u.qty, u.unit)} {u.name}<button aria-label={`Remove ${u.name} from ${r.name}`} onClick={() => void dropRecipe(u.id)} className="size-11 font-bold">×</button></li>)}</ul> : <p className="text-muted">Nothing linked, so it never sells out by itself.</p>}</li>)}</ul></section>
        </div>
      )}
    </div>
  );
}
