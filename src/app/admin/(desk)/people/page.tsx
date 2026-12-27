import { PeopleView } from './view';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';

export const metadata = { title: 'People' };
export default async function People() {
  const { tenant, staff } = await requireStaff('OWNER');
  const people = await withTenant(tenant.id, (tx) => tx.staffUser.findMany({ orderBy: { name: 'asc' } }));
  return <PeopleView people={people.map((p) => ({ id: p.id, name: p.name, role: p.role, email: p.email, pin: !!p.pinHash, active: p.active, you: p.id === staff.id }))} />;
}
