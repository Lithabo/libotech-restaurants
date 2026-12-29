import Link from 'next/link';
import { PinPad, Till } from './till';
import { openShiftHere } from '../../till-actions';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { isPractice } from '@/lib/practice';
import { loadMenu } from '@/lib/menu';

export const metadata = { title: 'Till' };

export default async function TillPage() {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER', 'CASHIER');
  const shift = await openShiftHere();
  if (shift) return <Till key={shift.id} menu={await loadMenu(tenant.id)} cashier={shift.name} />;
  const people = await withTenant(tenant.id, (tx) => tx.staffUser.findMany({ where: { active: true, pinHash: { not: null }, role: { in: ['OWNER', 'MANAGER', 'CASHIER'] } }, orderBy: { name: 'asc' }, select: { id: true, name: true, role: true } }));
  if (!people.length) return <div className="mx-auto flex max-w-lg flex-col items-start gap-4"><h1 className="title text-4xl">Give someone a till PIN first</h1><p className="text-lg">Each person at the till signs in with their own four digits, so every sale and cash-up has a name.</p>{staff.role === 'OWNER' ? <Link href="/admin/people" className="btn btn-main">Go to People</Link> : <p className="font-bold">Ask the owner to set one under People.</p>}</div>;
  return <>{isPractice(tenant) && <p className="pb-5 text-center text-lg">The practice PIN is <strong>2580</strong>. Type any amount for the cash in the drawer.</p>}<PinPad people={people} /></>;
}
