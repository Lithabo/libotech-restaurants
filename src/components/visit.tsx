import { AreaMap, type Pin } from './area-map';
import { Social } from './social';
import type { Tenant } from '@/lib/tenant';
import { rand } from '@/lib/format';
import { onWhatsapp } from '@/lib/shop';
import { hhmm, type Hours } from '@/lib/hours';

const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const words = (h?: Hours) => (!h || h.closed ? 'Closed' : h.opens === 0 && h.closes === 1440 ? 'Open 24 hours' : `${hhmm(h.opens)} to ${hhmm(h.closes)}`);

/** Neighbouring days with the same hours share a line: "Monday to Friday". */
function lines(week: Hours[]) {
  const out: { from: number; to: number; text: string }[] = [];
  for (const d of [1, 2, 3, 4, 5, 6, 0]) {
    const text = words(week.find((h) => h.weekday === d));
    const last = out.at(-1);
    if (last?.text === text) last.to = d; else out.push({ from: d, to: d, text });
  }
  return out.map((l) => ({ days: l.from === 1 && l.to === 0 ? 'Every day' : l.from === l.to ? names[l.from]! : `${names[l.from]} to ${names[l.to]}`, text: l.text }));
}

export function Visit({ t, week, zones }: { t: Tenant; week: Hours[]; zones: { id: string; name: string; feeCents: number; minutes: number; lat: number | null; lng: number | null }[] }) {
  const chat = onWhatsapp(t); // before launch the fees are not settled yet
  const pins: Pin[] = zones.flatMap((z) => (z.lat !== null && z.lng !== null ? [{ id: z.id, name: z.name, note: chat ? undefined : rand(z.feeCents), lat: z.lat, lng: z.lng }] : []));
  if (t.lat !== null && t.lng !== null) pins.push({ id: 'shop', name: t.name, shop: true, lat: t.lat, lng: t.lng });
  const row = 'flex justify-between gap-6 border-t border-line py-3';
  return (
    <section id="visit" aria-labelledby="visit-h" className="scroll-mt-[var(--head)] py-14 text-ink lg:py-20">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <h2 id="visit-h" data-reveal className="shout shout-lg pb-9">Hours and directions</h2>
        <div className="grid gap-10 md:grid-cols-3 md:gap-12">
          <div data-reveal><h3 className="title pb-3 text-2xl">Find us</h3><address className={`${row} flex-col !justify-start gap-3 not-italic`}><span className="text-lg">{t.address}</span>{t.phone && <a className="font-semibold underline underline-offset-4" href={`tel:${t.phone.replace(/\s/g, '')}`}>{t.phone}</a>}{t.email && <a className="font-semibold break-all underline underline-offset-4" href={`mailto:${t.email}`}>{t.email}</a>}{(t.whatsapp || t.instagram) && <span className="flex flex-wrap gap-3 pt-2"><Social t={t} /></span>}</address></div>
          <div data-reveal><h3 className="title pb-3 text-2xl">Opening hours</h3>{!week.some((h) => !h.closed) ? <p className={`${row} !block text-lg`}>Call or WhatsApp us for today&rsquo;s hours.</p> : <dl>{lines(week).map((l) => <div key={l.days} className={row}><dt>{l.days}</dt><dd className="tab-nums font-semibold">{l.text}</dd></div>)}</dl>}</div>
          {t.deliveryEnabled && zones.length > 0 && <div data-reveal><h3 className="title pb-3 text-2xl">We deliver to</h3><dl>{zones.map((z) => <div key={z.id} className={row}><dt>{z.name}{!chat && <span className="block text-[15px] text-muted">about {t.prepMinutes + z.minutes} minutes</span>}</dt>{!chat && <dd className="tab-nums font-semibold">{rand(z.feeCents)}</dd>}</div>)}</dl>{chat && <p className="pt-1 text-muted">Ask us for the delivery fee when you order.</p>}</div>}
        </div>
        {t.deliveryEnabled && pins.length > 0 && <div className="pt-10"><AreaMap pins={pins} label="Map of where we deliver" /></div>}
      </div>
    </section>
  );
}
