'use client';
import { useState } from 'react';
import { ActionForm, Toggle } from '@/components/admin';
import { setStaff } from '../../actions';
import { addPerson, setPin } from '../../people-actions';

export type PersonRow = { id: string; name: string; role: string; email: string | null; pin: boolean; active: boolean; you: boolean };
const roles: [string, string, string][] = [
  ['CASHIER', 'Cashier', 'Uses the till and sees the orders'],
  ['KITCHEN', 'Kitchen', 'Sees orders, marks meals sold out, updates stock'],
  ['DRIVER', 'Driver', 'Sees only deliveries that are ready or on the road'],
  ['MANAGER', 'Manager', 'Everything except settings and people'],
  ['OWNER', 'Owner', 'Everything'],
];
const TILL = ['OWNER', 'MANAGER', 'CASHIER'];

export function PeopleView({ people }: { people: PersonRow[] }) {
  const [role, setRole] = useState('CASHIER');
  return (
    <div className="mx-auto grid max-w-6xl items-start gap-8 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div className="flex flex-col gap-6"><h1 className="title text-4xl">People</h1>
        {roles.map(([id, name, does]) => {
          const list = people.filter((p) => p.role === id);
          return list.length ? (
            <section key={id}><h2 className="text-2xl font-extrabold">{name}</h2><p className="pb-3 text-muted">{does}</p>
              <ul className="card card-list">{list.map((p) => (
                <li key={p.id} className="flex flex-col gap-3 border-b border-line p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><p className="text-lg font-extrabold">{p.name}{p.you && ' (you)'}</p><p className="break-words text-muted">{p.email ?? 'Till PIN only'}{p.email && p.pin && ', has a till PIN'}</p></div>{!p.you && <Toggle on={p.active} label={`${p.name} has access`} yes="Has access" no="No access" action={setStaff.bind(null, p.id)} />}</div>
                  {TILL.includes(p.role) && p.active && <details><summary className="min-h-8 font-bold underline">{p.pin ? 'Change' : 'Set'} the till PIN for {p.name}</summary><div className="max-w-xs pt-3"><ActionForm action={setPin.bind(null, p.id)} button="Save PIN" reset><label className="label">New PIN, 4 digits<input name="pin" required inputMode="numeric" maxLength={4} autoComplete="off" className="field" /></label></ActionForm></div></details>}
                </li>
              ))}</ul></section>
          ) : null;
        })}
      </div>
      <section className="flex flex-col gap-4 card p-6 lg:sticky lg:top-36 xl:top-9"><h2 className="text-2xl font-extrabold">Add someone</h2>
        <ActionForm action={addPerson} button="Add them" reset>
          <label className="label">Name<input name="name" required maxLength={60} className="field" /></label>
          <label className="label">Job<select name="role" value={role} onChange={(e) => setRole(e.target.value)} className="field">{roles.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
          <p className="-mt-2 text-muted">{roles.find(([id]) => id === role)![2]}</p>
          {TILL.includes(role) && <label className="label">Till PIN, 4 digits<input name="pin" inputMode="numeric" maxLength={4} autoComplete="off" className="field" /></label>}
          <label className="label">Email{TILL.includes(role) ? ', only if they sign in on their own' : ''}<input name="email" type="email" required={!TILL.includes(role)} className="field" /></label>
        </ActionForm>
        <p className="border-t border-line pt-4 text-muted">Sign the till tablet in with a cashier&apos;s email. Then nobody at the counter can open sales or settings.</p></section>
    </div>
  );
}
