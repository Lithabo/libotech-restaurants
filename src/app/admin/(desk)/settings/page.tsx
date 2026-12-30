import Link from 'next/link';
import { looks } from '@/lib/samples';
import { ActionForm } from '@/components/admin';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { dayAndTime } from '@/lib/format';
import { changePassword, removePerson, saveAbout, saveKeys, savePerson, saveShop } from '../../actions';

export const metadata = { title: 'Settings' };
const F = ({ label, name, value, ...p }: { label: string; name: string; value?: string } & React.InputHTMLAttributes<HTMLInputElement>) => <label className="label">{label}<input name={name} defaultValue={value} className="field" {...p} /></label>;

export default async function Settings() {
  const { tenant: t, staff } = await requireStaff();
  const password = (
    <section className="flex flex-col gap-4 card p-6"><h2 className="text-2xl font-extrabold">Your password</h2><ActionForm action={changePassword} button="Change password" reset><F label="Current password" name="now" type="password" required autoComplete="current-password" /><F label="New password" name="next" type="password" required minLength={12} autoComplete="new-password" /></ActionForm></section>
  );
  if (staff.role !== 'OWNER') return <div className="mx-auto flex max-w-lg flex-col gap-6"><h1 className="title text-4xl">Settings</h1>{password}</div>;
  const d = await withTenant(t.id, async (tx) => ({ owners: await tx.person.findMany({ orderBy: [{ sort: 'asc' }, { name: 'asc' }] }), meals: await tx.menuItem.findMany({ where: { archived: false }, orderBy: { name: 'asc' }, select: { id: true, name: true } }), s: await tx.tenantSecret.findUnique({ where: { tenantId: t.id } }), log: await tx.auditLog.findMany({ orderBy: { at: 'desc' }, take: 20 }), msgs: await tx.notification.groupBy({ by: ['channel', 'status'], _count: true }) }));
  const state = (on: unknown) => (on ? 'Saved. Paste a new one to replace it.' : 'Not connected yet');
  return (
    <div className="grid items-start gap-8 lg:grid-cols-2">
      <section className="flex flex-col gap-4 card p-6">
        <h1 className="title text-4xl">Settings</h1>
        <ActionForm action={saveShop} button="Save details">
          <F label="Restaurant name" name="name" value={t.name} required /><F label="Headline" name="heroTitle" value={t.heroTitle} required /><F label="Line under the headline" name="heroText" value={t.heroText} maxLength={200} />
          <label className="label">Front page photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="field" /></label>
          <label className="label">Small square logo<input name="logo" type="file" accept="image/jpeg,image/png,image/webp" className="field" /></label>
          <label className="label">Wide logo with your name in it<input name="wordmark" type="file" accept="image/jpeg,image/png,image/webp" className="field" /></label>
          {t.wordmarkImageId && <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="noWordmark" className="size-5" />Remove the wide logo</label>}
          <F label="Note above the menu" name="menuNote" value={t.menuNote} maxLength={160} placeholder="Closed on Good Friday" />
          <fieldset className="flex flex-col gap-4 border-y border-line py-5"><legend className="float-left mb-4 w-full text-xl font-extrabold">Special on the front page</legend>
            <label className="label">Meal<select name="promoItemId" defaultValue={t.promoItemId ?? ''} className="field"><option value="">No special right now</option>{d.meals.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
            <F label="Special headline" name="promoTitle" value={t.promoTitle} maxLength={40} /><F label="Line under the special" name="promoText" value={t.promoText} maxLength={160} /><label className="label">Special photo<input name="promoPhoto" type="file" accept="image/jpeg,image/png,image/webp" className="field" /></label>
          </fieldset>
          <label className="label">Look<select name="theme" defaultValue={t.theme} className="field">{looks.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
          <F label="Address" name="address" value={t.address} /><div className="grid gap-4 sm:grid-cols-2"><F label="Phone" name="phone" value={t.phone} /><F label="Email" name="email" type="email" value={t.email} required /><F label="WhatsApp number" name="whatsapp" value={t.whatsapp} inputMode="tel" placeholder="082 123 4567" /><F label="Instagram name" name="instagram" value={t.instagram && `@${t.instagram}`} placeholder="@yourkitchen" /><F label="VAT number, if registered" name="vatNumber" value={t.vatNumber ?? ''} inputMode="numeric" /><F label="Kitchen minutes" name="prep" value={String(t.prepMinutes)} inputMode="numeric" /><F label="Smallest order in rand" name="min" value={String(t.minOrderCents / 100)} inputMode="decimal" /><F label="Rand value of one point" name="point" value={(t.pointValueCents / 100).toFixed(2)} inputMode="decimal" /></div>
          <fieldset className="flex flex-col border-t border-line pt-5"><legend className="float-left mb-1 w-full text-xl font-extrabold">How customers get their food</legend><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="delivery" defaultChecked={t.deliveryEnabled} className="size-5" />We make our own deliveries</label><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="collection" defaultChecked={t.collectionEnabled} className="size-5" />Customers can collect</label><p className="text-muted">Set your areas and fees under Hours. Add your drivers under People.</p></fieldset>
          <fieldset className="flex flex-col border-t border-line pt-5"><legend className="float-left mb-1 w-full text-xl font-extrabold">Paying on site</legend><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="payAtCounter" defaultChecked={t.payAtCounter} className="size-5" />Customers can pay when they collect</label><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="payAtDoor" defaultChecked={t.payAtDoor} className="size-5" />Customers can pay the driver at the door</label><p className="text-muted">Cash or card. The order goes to the kitchen before it is paid, and staff take the money when they hand it over.</p></fieldset>
          <label className="flex min-h-11 items-center gap-3 border-t border-line pt-5"><input type="checkbox" name="listed" defaultChecked={t.listed} className="size-5" />Show my kitchen on Takeaway Pro</label>
        </ActionForm>
      </section>
      <div className="flex flex-col gap-8">
        <section className="flex flex-col gap-4 card p-6">
          <h2 className="text-2xl font-extrabold">About us</h2><p>This part shows on your website once you add your story, a photo or a person.</p>
          <ActionForm action={saveAbout} button="Save About us">
            <label className="label">Your story<textarea name="about" rows={4} maxLength={700} defaultValue={t.aboutText} className="field" /></label>
            {t.aboutImageId && <img src={`/media/${t.aboutImageId}?w=480`} alt="About us photo" className="max-h-56 w-fit rounded-[18px]" />}
            <label className="label">Photo of the shop or team<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="field" /></label>
            {t.aboutImageId && <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="remove" className="size-5" />Remove this photo</label>}
          </ActionForm>
          <h3 className="border-t border-line pt-5 text-xl font-extrabold">Owners, team and more photos</h3>
          {d.owners.length > 0 && <ul>{d.owners.map((p) => <li key={p.id} className="flex items-center gap-4 border-b border-line py-3">{p.imageId ? <img src={`/media/${p.imageId}?w=480`} alt="" className="size-14 rounded-full object-cover object-top" /> : <span aria-hidden className="grid size-14 place-items-center rounded-full bg-soft text-xl font-bold">{p.name[0]}</span>}<div className="min-w-0 flex-1"><p className="font-bold">{p.name}</p><p className="text-muted">{p.role}</p></div><form action={removePerson.bind(null, p.id)}><button aria-label={`Remove ${p.name}`} className="min-h-11 px-2 font-bold underline">Remove</button></form></li>)}</ul>}
          <ActionForm action={savePerson} button="Save photo" reset><p>Use an existing name to change its photo or role.</p><div className="grid gap-4 sm:grid-cols-2"><F label="Name or caption" name="name" required maxLength={60} /><F label="Role, if it is a person" name="role" placeholder="Owner" maxLength={60} /></div><label className="label">Photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="field" /></label></ActionForm>
        </section>
        <section className="flex flex-col gap-4 card p-6">
          <h2 className="text-2xl font-extrabold">WhatsApp messages</h2><p>For sending order updates by WhatsApp. Keys are encrypted and never shown again. To take card payments, go to <Link href="/admin/payments" className="font-bold underline underline-offset-4">Payments</Link>.</p>
          <ActionForm action={saveKeys} button="Save keys" reset>
            <F label="WhatsApp phone number ID" name="phoneId" autoComplete="off" placeholder={d.s?.whatsappPhoneId ?? 'Not connected yet'} /><F label="WhatsApp access token" name="whatsapp" type="password" autoComplete="off" placeholder={state(d.s?.whatsappTokenEnc)} />
          </ActionForm>
          {d.msgs.length > 0 && <p>Messages so far: {d.msgs.map((m) => `${m._count} ${m.channel} ${m.status.toLowerCase()}`).join(', ')}.</p>}
        </section>
        {password}
        <section className="card p-6"><h2 className="pb-2 text-2xl font-extrabold">Recent changes</h2>{d.log.length ? <ul>{d.log.map((l) => <li key={l.id} className="border-t border-line py-2"><strong>{l.actor}</strong>: {l.action}{l.detail && `, ${l.detail}`}<br /><span className="text-muted">{dayAndTime(l.at)}</span></li>)}</ul> : <p>Changes to prices, hours and staff show here.</p>}</section>
      </div>
    </div>
  );
}
