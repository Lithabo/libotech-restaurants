import { ActionForm } from '@/components/admin';
import { cateringWords } from '@/components/catering';
import { Chat } from '@/components/social';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { dayAndTime, dayName } from '@/lib/format';
import { whatsapp } from '@/lib/social';
import { removeCatering, saveCatering, setCateringDone } from '../../actions';

export const metadata = { title: 'Catering' };

export default async function CateringDesk() {
  const { tenant: t } = await requireStaff('OWNER', 'MANAGER');
  const all = await withTenant(t.id, (tx) => tx.cateringRequest.findMany({ orderBy: [{ done: 'asc' }, { createdAt: 'desc' }], take: 100 }));
  const waiting = all.filter((r) => !r.done), done = all.filter((r) => r.done);
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="flex flex-col gap-5">
        <h1 className="title text-4xl">Catering</h1>
        {!waiting.length && <p className="text-lg">{t.cateringEnabled ? 'No requests waiting. When someone asks for a price on your website, it shows here.' : 'Catering is off. Switch it on and people can ask you for a price for their function.'}</p>}
        {waiting.map((r) => (
          <article key={r.id} className="card flex flex-col gap-3 p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1"><h2 className="text-2xl font-extrabold">{r.guests} people on {dayName(r.date)}</h2><span className="text-muted">Asked {dayAndTime(r.createdAt)}</span></div>
            <p className="text-lg"><strong>{r.name}</strong>, {r.phone}<br />{r.place}</p>
            {r.message && <p className="max-w-[60ch] text-lg break-words whitespace-pre-line">{r.message}</p>}
            <div className="flex flex-wrap gap-3 pt-1">
              <a className="btn btn-main" target="_blank" rel="noreferrer" href={whatsapp(r.phone, `Hi ${r.name}, this is ${t.name}. Thank you for asking about catering for ${r.guests} people on ${dayName(r.date)}.`)}><Chat />Answer on WhatsApp</a>
              <a className="btn btn-line" href={`tel:${r.phone}`}>Call</a>
              <form action={setCateringDone.bind(null, r.id, true)}><button className="btn btn-line" aria-label={`Mark ${r.name} as answered`}>Mark as answered</button></form>
            </div>
          </article>
        ))}
        {done.length > 0 && <section className="card p-6"><h2 className="pb-2 text-2xl font-extrabold">Answered</h2><ul>{done.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-5 border-t border-line py-2"><span><strong>{r.name}</strong>, {r.phone}, {r.guests} people on {dayName(r.date)}</span><span className="flex gap-4"><form action={setCateringDone.bind(null, r.id, false)}><button aria-label={`Put ${r.name} back`} className="min-h-11 font-bold underline">Put back</button></form><form action={removeCatering.bind(null, r.id)}><button aria-label={`Delete ${r.name}`} className="min-h-11 font-bold underline">Delete</button></form></span></li>)}</ul></section>}
      </div>
      <section className="card flex flex-col gap-4 p-6">
        <h2 className="text-2xl font-extrabold">On your website</h2>
        <ActionForm action={saveCatering} button="Save catering">
          <label className="flex min-h-11 items-center gap-3 font-bold"><input type="checkbox" name="on" defaultChecked={t.cateringEnabled} className="size-5" />Take catering requests</label>
          <label className="label">Your words<textarea name="words" rows={4} maxLength={240} defaultValue={t.cateringText} placeholder={cateringWords(t)} className="field" /></label>
          {t.cateringImageId && <img src={`/media/${t.cateringImageId}?w=480`} alt="Catering photo" className="max-h-48 w-fit rounded-[18px]" />}
          <label className="label">Photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="field" /></label>
        </ActionForm>
      </section>
    </div>
  );
}
