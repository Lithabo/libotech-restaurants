import { ActionForm, Toggle } from '@/components/admin';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { longDate, rand } from '@/lib/format';
import { saveFreeMeal, saveVoucher, setVoucher } from '../../actions';

export const metadata = { title: 'Promotions' };

export default async function Promotions() {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER');
  const vs = await withTenant(tenant.id, (tx) => tx.voucher.findMany({ orderBy: { createdAt: 'desc' }, include: { _count: { select: { uses: true } } } }));
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
      <section className="flex flex-col gap-5">
        <h1 className="title text-4xl">Promotions</h1>
        {!vs.length && <p className="text-lg">No promo codes yet. Create one and share the code.</p>}
        <ul className="card card-list">{vs.map((v) => (
          <li key={v.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-line p-5">
            <div><p className="text-xl font-extrabold">{v.code}</p><p>{v.kind === 'PERCENT' ? `${v.value}% off` : `${rand(v.value)} off`}{v.minSpendCents ? ` when meals reach ${rand(v.minSpendCents)}` : ''}{v.oncePerPerson ? ', once per person' : ''}</p><p className="text-muted">Used {v._count.uses}{v.maxUses ? ` of ${v.maxUses}` : ''} times{v.endsAt ? `. Ends ${longDate(v.endsAt)}` : ''}</p></div>
            <Toggle on={v.active} label={`${v.code} active`} yes="On" no="Off" action={setVoucher.bind(null, v.id)} />
          </li>
        ))}</ul>
      </section>
      <div className="flex flex-col gap-8">
      <section className="card p-6">
        <h2 className="pb-4 text-2xl font-extrabold">New promo code</h2>
        <ActionForm action={saveVoucher} button="Create promo code" reset>
          <label className="label">Code<input name="code" required maxLength={20} className="field uppercase" /></label>
          <div className="grid grid-cols-2 gap-4"><label className="label">Type<select name="kind" className="field"><option value="AMOUNT">Rand off</option><option value="PERCENT">Percent off</option></select></label><label className="label">How much<input name="value" required inputMode="decimal" className="field" /></label></div>
          <div className="grid grid-cols-2 gap-4"><label className="label">Smallest spend<input name="min" inputMode="decimal" placeholder="None" className="field" /></label><label className="label">Total uses<input name="maxUses" inputMode="numeric" placeholder="No limit" className="field" /></label></div>
          <label className="label">Last day<input name="ends" type="date" className="field" /></label>
          <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="once" defaultChecked className="size-5" />Once per person</label>
        </ActionForm>
      </section>
      {staff.role === 'OWNER' && <section className="card flex flex-col gap-4 p-6">
        <h2 className="text-2xl font-extrabold">Free meal reward</h2>
        <p>{tenant.freeMealEvery > 1 ? 'This is on.' : 'This is off.'} A customer who signs in and keeps ordering gets their biggest meal free. You pay for that meal, so set a limit you can afford.</p>
        <ActionForm action={saveFreeMeal} button="Save reward">
          <label className="flex min-h-11 items-center gap-3 font-bold"><input type="checkbox" name="on" defaultChecked={tenant.freeMealEvery > 1} className="size-5" />Give a free meal</label>
          <div className="grid grid-cols-2 gap-4"><label className="label">Which order is free<input name="every" required type="number" inputMode="numeric" min={3} max={30} defaultValue={tenant.freeMealEvery > 1 ? tenant.freeMealEvery : 10} className="field" /></label><label className="label">Up to, in rand<input name="max" required inputMode="decimal" defaultValue={tenant.freeMealMaxCents / 100} className="field" /></label></div>
        </ActionForm>
      </section>}
      </div>
    </div>
  );
}
