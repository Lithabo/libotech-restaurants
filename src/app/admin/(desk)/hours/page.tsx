import { ActionForm } from '@/components/admin';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { rand } from '@/lib/format';
import { hhmm } from '@/lib/hours';
import { AreaMap } from '@/components/area-map';
import { findAreas, movePin, removeSpecial, removeZone, saveHours, saveSpecial, saveZone } from '../../actions';

export const metadata = { title: 'Hours' };
const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default async function HoursPage() {
  const { tenant } = await requireStaff('OWNER', 'MANAGER');
  const d = await withTenant(tenant.id, async (tx) => ({ week: await tx.openingHours.findMany(), special: await tx.specialHours.findMany({ orderBy: { date: 'asc' } }), zones: await tx.deliveryZone.findMany({ orderBy: { feeCents: 'asc' } }) }));
  const pins = d.zones.flatMap((z) => (z.lat !== null && z.lng !== null ? [{ id: z.id, name: z.name, note: rand(z.feeCents), lat: z.lat, lng: z.lng }] : []));
  const missing = d.zones.length > pins.length || tenant.lat === null;
  const all = tenant.lat !== null && tenant.lng !== null ? [...pins, { id: 'shop', name: tenant.name, shop: true, lat: tenant.lat, lng: tenant.lng }] : pins;
  return (
    <div className="grid items-start gap-8 lg:grid-cols-2">
      <section className="flex flex-col gap-4 card p-6">
        <h1 className="title text-4xl">Hours</h1><p>A closing time earlier than the opening time runs past midnight.</p>
        <ActionForm action={saveHours} button="Save hours">
          {[1, 2, 3, 4, 5, 6, 0].map((w) => { const h = d.week.find((x) => x.weekday === w); return (
            <fieldset key={w} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3"><legend className="sr-only">{names[w]}</legend>
              <label className="flex min-h-11 w-full items-center gap-3 font-bold sm:w-36"><input type="checkbox" name={`open-${w}`} defaultChecked={!!h && !h.closed} className="size-5" />{names[w]}</label>
              <span className="flex items-center gap-3"><input type="time" aria-label={`${names[w]} opens`} name={`from-${w}`} defaultValue={hhmm(h?.opens ?? 600)} className="field max-w-32" /><span>to</span><input type="time" aria-label={`${names[w]} closes`} name={`to-${w}`} defaultValue={hhmm(h?.closes ?? 1260)} className="field max-w-32" /></span>
            </fieldset>); })}
        </ActionForm>
      </section>
      <div className="flex flex-col gap-8">
        <section className="flex flex-col gap-4 card p-6">
          <h2 className="text-2xl font-extrabold">Holidays and special days</h2>
          <ul>{d.special.map((s) => <li key={s.id} className="flex items-center justify-between gap-4 border-t border-line py-2"><span><strong>{s.date}</strong> {s.closed ? 'closed' : `${hhmm(s.opens)} to ${hhmm(s.closes)}`}{s.note && `, ${s.note}`}</span><form action={removeSpecial.bind(null, s.id)}><button aria-label={`Remove ${s.date}`} className="min-h-11 font-bold underline">Remove</button></form></li>)}</ul>
          <ActionForm action={saveSpecial} button="Save special day" reset>
            <div className="grid grid-cols-2 gap-4"><label className="label">Date<input type="date" name="date" required className="field" /></label><label className="label">What happens<select name="what" className="field"><option value="closed">Closed all day</option><option value="hours">Different hours</option></select></label><label className="label">Opens<input type="time" name="from" defaultValue="10:00" className="field" /></label><label className="label">Closes<input type="time" name="to" defaultValue="14:00" className="field" /></label></div>
            <label className="label">Name of the day<input name="note" maxLength={60} className="field" /></label>
          </ActionForm>
        </section>
        <section className="flex flex-col gap-4 card p-6">
          <h2 className="text-2xl font-extrabold">Delivery areas</h2>
          <ul>{d.zones.map((z) => <li key={z.id} className="flex items-center justify-between gap-4 border-t border-line py-2"><span><strong>{z.name}</strong> {rand(z.feeCents)}, {z.minutes} minutes away</span><form action={removeZone.bind(null, z.id)}><button aria-label={`Remove ${z.name}`} className="min-h-11 font-bold underline">Remove</button></form></li>)}</ul>
          <ActionForm action={saveZone} button="Save area" reset><p>Use an existing name to change its fee.</p><label className="label">Area<input name="name" required maxLength={60} className="field" /></label><div className="grid grid-cols-2 gap-4"><label className="label">Fee in rand<input name="fee" required inputMode="decimal" className="field" /></label><label className="label">Driving minutes<input name="minutes" required inputMode="numeric" className="field" /></label></div></ActionForm>
          {d.zones.length > 0 && <div className="flex flex-col gap-4 border-t border-line pt-5"><h3 className="text-xl font-extrabold">Map on your website</h3>
            {all.length > 0 && <><p>Drag a name if it sits in the wrong place.</p><AreaMap pins={all} label="Map of your delivery areas" onMove={movePin} /></>}
            {missing && <ActionForm action={findAreas} button={all.length ? 'Find the missing ones' : 'Put my areas on the map'}><p>{all.length ? 'Some places are not on the map yet.' : 'Customers then see where you deliver.'}</p></ActionForm>}
          </div>}
        </section>
      </div>
    </div>
  );
}
