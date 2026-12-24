import { ActionForm, Toggle } from '@/components/admin';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { dayAndTime } from '@/lib/format';
import { siteUrl } from '@/lib/tenant';
import { addStaff, changePassword, saveKeys, saveShop, setStaff } from '../../actions';

export const metadata = { title: 'Settings' };
const F = ({ label, name, value, ...p }: { label: string; name: string; value?: string } & React.InputHTMLAttributes<HTMLInputElement>) => <label className="label">{label}<input name={name} defaultValue={value} className="field" {...p} /></label>;

export default async function Settings() {
  const { tenant: t, staff } = await requireStaff();
  const password = (
    <section className="flex flex-col gap-4 bg-surface p-6"><h2 className="text-2xl font-extrabold">Your password</h2><ActionForm action={changePassword} button="Change password" reset><F label="Current password" name="now" type="password" required autoComplete="current-password" /><F label="New password" name="next" type="password" required minLength={12} autoComplete="new-password" /></ActionForm></section>
  );
  if (staff.role !== 'OWNER') return <div className="mx-auto flex max-w-lg flex-col gap-6"><h1 className="title text-4xl">Settings</h1>{password}</div>;
  const d = await withTenant(t.id, async (tx) => ({ meals: await tx.menuItem.findMany({ where: { archived: false }, orderBy: { name: 'asc' }, select: { id: true, name: true } }), s: await tx.tenantSecret.findUnique({ where: { tenantId: t.id } }), team: await tx.staffUser.findMany({ orderBy: { name: 'asc' } }), log: await tx.auditLog.findMany({ orderBy: { at: 'desc' }, take: 20 }), msgs: await tx.notification.groupBy({ by: ['channel', 'status'], _count: true }) }));
  const state = (on: unknown) => (on ? 'Saved. Paste a new one to replace it.' : 'Not connected yet');
  return (
    <div className="grid items-start gap-8 lg:grid-cols-2">
      <section className="flex flex-col gap-4 bg-surface p-6">
        <h1 className="title text-4xl">Settings</h1>
        <ActionForm action={saveShop} button="Save details">
          <F label="Restaurant name" name="name" value={t.name} required /><F label="Headline" name="heroTitle" value={t.heroTitle} required /><F label="Line under the headline" name="heroText" value={t.heroText} maxLength={200} />
          <label className="label">Front page photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="field" /></label>
          <label className="label">Logo<input name="logo" type="file" accept="image/jpeg,image/png,image/webp" className="field" /></label>
          <fieldset className="flex flex-col gap-4 border-y border-line py-5"><legend className="float-left mb-4 w-full text-xl font-extrabold">Special on the front page</legend>
            <label className="label">Meal<select name="promoItemId" defaultValue={t.promoItemId ?? ''} className="field"><option value="">No special right now</option>{d.meals.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
            <F label="Special headline" name="promoTitle" value={t.promoTitle} maxLength={40} /><F label="Line under the special" name="promoText" value={t.promoText} maxLength={160} /><label className="label">Special photo<input name="promoPhoto" type="file" accept="image/jpeg,image/png,image/webp" className="field" /></label>
          </fieldset>
          <label className="label">Look<select name="theme" defaultValue={t.theme} className="field"><option value="docket">The docket</option><option value="wall">The painted wall</option></select></label>
          <F label="Address" name="address" value={t.address} /><div className="grid gap-4 sm:grid-cols-2"><F label="Phone" name="phone" value={t.phone} /><F label="Email" name="email" type="email" value={t.email} required /><F label="VAT number, if registered" name="vatNumber" value={t.vatNumber ?? ''} inputMode="numeric" /><F label="Kitchen minutes" name="prep" value={String(t.prepMinutes)} inputMode="numeric" /><F label="Smallest order in rand" name="min" value={String(t.minOrderCents / 100)} inputMode="decimal" /><F label="Rand value of one point" name="point" value={(t.pointValueCents / 100).toFixed(2)} inputMode="decimal" /></div>
          <div className="flex flex-wrap gap-x-8"><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="delivery" defaultChecked={t.deliveryEnabled} className="size-5" />Delivery</label><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="collection" defaultChecked={t.collectionEnabled} className="size-5" />Collection</label></div>
        </ActionForm>
      </section>
      <div className="flex flex-col gap-8">
        <section className="flex flex-col gap-4 bg-surface p-6">
          <h2 className="text-2xl font-extrabold">Connections</h2><p>Keys are encrypted and never shown again. In Paystack, set the webhook address to <code className="break-all">{await siteUrl()}/api/webhooks/paystack/{t.slug}</code></p>
          <ActionForm action={saveKeys} button="Save keys" reset>
            <F label="Paystack secret key" name="paystack" type="password" autoComplete="off" placeholder={state(d.s?.paystackSecretEnc)} /><F label="Paystack signing secret" name="webhook" type="password" autoComplete="off" placeholder={state(d.s?.paystackWebhookEnc)} />
            <F label="WhatsApp phone number ID" name="phoneId" autoComplete="off" placeholder={d.s?.whatsappPhoneId ?? 'Not connected yet'} /><F label="WhatsApp access token" name="whatsapp" type="password" autoComplete="off" placeholder={state(d.s?.whatsappTokenEnc)} />
          </ActionForm>
          {d.msgs.length > 0 && <p>Messages so far: {d.msgs.map((m) => `${m._count} ${m.channel} ${m.status.toLowerCase()}`).join(', ')}.</p>}
        </section>
        <section className="flex flex-col gap-4 bg-surface p-6">
          <h2 className="text-2xl font-extrabold">Staff</h2>
          <ul>{d.team.map((s) => <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3"><span><strong>{s.name}</strong>, {s.role.toLowerCase()}<br /><span className="text-muted">{s.email}</span></span>{s.id !== staff.id && <Toggle on={s.active} label={`${s.name} can sign in`} yes="Has access" no="No access" action={setStaff.bind(null, s.id)} />}</li>)}</ul>
          <ActionForm action={addStaff} button="Add staff" reset><div className="grid gap-4 sm:grid-cols-2"><F label="Name" name="name" required /><F label="Email" name="email" type="email" required /></div><label className="label">Role<select name="role" defaultValue="KITCHEN" className="field"><option value="KITCHEN">Kitchen: orders and stock</option><option value="MANAGER">Manager: everything except settings</option><option value="OWNER">Owner: everything</option></select></label></ActionForm>
        </section>
        {password}
        <section className="bg-surface p-6"><h2 className="pb-2 text-2xl font-extrabold">Recent changes</h2>{d.log.length ? <ul>{d.log.map((l) => <li key={l.id} className="border-t border-line py-2"><strong>{l.actor}</strong>: {l.action}{l.detail && `, ${l.detail}`}<br /><span className="text-muted">{dayAndTime(l.at)}</span></li>)}</ul> : <p>Changes to prices, hours and staff show here.</p>}</section>
      </div>
    </div>
  );
}
