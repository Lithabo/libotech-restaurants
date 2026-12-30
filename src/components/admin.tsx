'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useActionState, useEffect, useRef, useState, useTransition } from 'react';
import { Icon } from './icons';
import { saveMeal, setPaused, type Result } from '@/app/admin/actions';

/** Where a new group of links starts, so the list reads as a few short ones. */
const breaks = new Set(['Menu', 'Sales', 'Hours']);

export function AdminNav({ links }: { links: [href: string, name: string, waiting?: number][] }) {
  // LiboTech's own pages live under /libotech on the server, but not in the address people see.
  const path = usePathname().replace(/^\/libotech/, '');
  const nav = useRef<HTMLElement>(null);
  // On a phone the tabs sit at the bottom and scroll sideways, so bring the open one into view without moving the page.
  useEffect(() => {
    const bar = nav.current!, on = bar.querySelector<HTMLElement>('[aria-current]');
    if (on) bar.scrollLeft = on.offsetLeft - bar.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2;
  }, [path]);
  return (
    <nav ref={nav} aria-label="Dashboard" className="desk-nav">
      {links.map(([href, name, waiting]) => {
        const here = href === '/admin' || href === '/control' ? path === href : path.startsWith(href);
        return <Link key={href} href={href} aria-current={here ? 'page' : undefined} data-break={breaks.has(name) || undefined}><Icon name={name} />{name}{!!waiting && <span aria-hidden className="desk-badge tab-nums">{waiting}</span>}</Link>;
      })}
    </nav>
  );
}

export function PauseButton({ paused }: { paused: boolean }) {
  const [busy, start] = useTransition();
  return <button disabled={busy} aria-pressed={paused} onClick={() => start(async () => { await setPaused(!paused); })} className={`btn ${paused ? 'bg-alert text-white' : 'btn-line desk-pause'}`}>{paused ? 'Orders paused. Resume' : 'Taking orders. Pause'}</button>;
}

/** A form that shows its own saved or error message and clears itself when asked. */
export function ActionForm({ action, button, reset, className = '', children }: { action: (p: Result, f: FormData) => Promise<Result>; button: string; reset?: boolean; className?: string; children: React.ReactNode }) {
  const [n, setN] = useState(0);
  const [s, act, busy] = useActionState(async (p: Result, f: FormData) => { const r = await action(p, f); if (r.ok && reset) setN((x) => x + 1); return r; }, {});
  // Submitting by hand keeps what was typed when something needs fixing.
  const [, start] = useTransition();
  return (
    <form key={n} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); start(() => act(f)); }} className={`flex flex-col gap-4 ${className}`}>
      {children}
      <div className="flex flex-wrap items-center gap-4"><button disabled={busy} className="btn btn-main">{button}</button><p role={s.error ? 'alert' : 'status'} className={`font-bold ${s.error ? 'text-alert' : ''}`}>{!busy && (s.error ?? s.ok) && <span className="note">{s.error ?? s.ok}{s.link && <> <Link href={s.link.href} className="underline underline-offset-4">{s.link.name}</Link></>}</span>}</p></div>
    </form>
  );
}

export function Toggle({ on, label, yes, no, action }: { on: boolean; label: string; yes: string; no: string; action: (next: boolean) => Promise<Result> }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState('');
  return <span className="inline-flex items-center gap-3">{error && <span role="alert" className="font-bold text-alert">{error}</span>}<button type="button" role="switch" aria-checked={on} aria-label={label} disabled={busy} onClick={() => start(async () => { const r = await action(!on); setError(r.error ?? ''); })} className={`btn btn-line min-h-11 py-1 ${on ? '' : 'text-alert'}`}><span aria-hidden className={`switch ${on ? 'bg-action' : 'bg-alert'}`} data-on={on} />{on ? yes : no}</button></span>;
}

type G = { id?: string; name: string; min: number; max: number; options: { id?: string; name: string; price: string; available: boolean }[] };
export function MealForm({ id, meal, categories }: { id: string | null; meal: { name: string; description: string; price: string; category: string; available: boolean; imageId: string | null; groups: G[] }; categories: string[] }) {
  const [groups, setGroups] = useState<(G & { k: number })[]>(meal.groups.map((g, k) => ({ ...g, k })));
  const [preview, setPreview] = useState<string | null>(meal.imageId ? `/media/${meal.imageId}` : null);
  const [fresh, setFresh] = useState(!categories.length);
  const edit = (i: number, patch: Partial<G>) => setGroups((gs) => gs.map((g, j) => (j === i ? { ...g, ...patch } : g)));
  return (
    <ActionForm action={saveMeal.bind(null, id)} button="Save meal" className="gap-6">
      <input type="hidden" name="groups" value={JSON.stringify(groups.map(({ k: _k, ...g }) => g))} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-5 card p-6">
          <label className="label">Name<input name="name" required maxLength={80} defaultValue={meal.name} className="field" /></label>
          <label className="label">Description<textarea name="description" rows={2} maxLength={300} defaultValue={meal.description} className="field" /></label>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="label">Price in rand<input name="price" required inputMode="decimal" defaultValue={meal.price} className="field" /></label>
            {fresh ? <label className="label">New section<input name="newCategory" required maxLength={40} className="field" /></label> : <label className="label">Section<select name="category" defaultValue={meal.category} onChange={(e) => e.target.value === '+' && setFresh(true)} className="field">{categories.map((c) => <option key={c}>{c}</option>)}<option value="+">Add a new section</option></select></label>}
          </div>
          <label className="flex min-h-11 items-center gap-3 font-bold"><input type="checkbox" name="available" defaultChecked={meal.available} className="size-5" />In stock</label>
        </div>
        <div className="flex flex-col gap-4 card p-6">
          {preview ? <img src={preview} alt="Meal photo" className="aspect-square w-full rounded-[18px] object-cover" /> : <div className="grid aspect-square place-items-center rounded-[18px] bg-soft p-6 text-center text-onpage">No photo yet. Shoot in daylight, straight on, with one meal in the frame.</div>}
          <label className="label">Photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="field" onChange={(e) => { const f = e.target.files?.[0]; if (f) setPreview(URL.createObjectURL(f)); }} /></label>
        </div>
      </div>
      <section className="flex flex-col gap-5">
        <h2 className="text-2xl font-extrabold">Choices and toppings</h2>
        {groups.map((g, i) => (
          <fieldset key={g.k} className="flex flex-col gap-4 card p-6">
            <legend className="sr-only">Option group {g.name || i + 1}</legend>
            <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_130px_130px_auto]">
              <label className="label">Group name<input required value={g.name} onChange={(e) => edit(i, { name: e.target.value })} className="field" /></label>
              <label className="label">Must choose<input type="number" min={0} max={20} value={g.min} onChange={(e) => edit(i, { min: +e.target.value })} className="field" /></label>
              <label className="label">May choose<input type="number" min={1} max={20} value={g.max} onChange={(e) => edit(i, { max: +e.target.value })} className="field" /></label>
              <button type="button" onClick={() => setGroups(groups.filter((_, j) => j !== i))} className="btn btn-line">Remove group</button>
            </div>
            {g.options.map((o, j) => {
              const set = (p: Partial<typeof o>) => edit(i, { options: g.options.map((x, n) => (n === j ? { ...x, ...p } : x)) });
              return (
                <div key={j} className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
                  <input aria-label="Option name" required value={o.name} onChange={(e) => set({ name: e.target.value })} className="field flex-[1_1_180px]" />
                  <input aria-label={`Extra price for ${o.name}`} inputMode="decimal" value={o.price} onChange={(e) => set({ price: e.target.value })} className="field max-w-28" />
                  <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={o.available} onChange={(e) => set({ available: e.target.checked })} className="size-5" />In stock</label>
                  <button type="button" onClick={() => edit(i, { options: g.options.filter((_, n) => n !== j) })} className="min-h-11 px-2 font-bold underline">Remove</button>
                </div>
              );
            })}
            <button type="button" onClick={() => edit(i, { options: [...g.options, { name: '', price: '0', available: true }] })} className="btn btn-line self-start">Add an option</button>
          </fieldset>
        ))}
        <button type="button" onClick={() => setGroups([...groups, { k: Math.max(-1, ...groups.map((g) => g.k)) + 1, name: '', min: 0, max: 1, options: [{ name: '', price: '0', available: true }] }])} className="btn btn-line self-start">Add a group</button>
      </section>
    </ActionForm>
  );
}
