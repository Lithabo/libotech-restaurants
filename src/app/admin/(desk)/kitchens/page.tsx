import { cookies } from 'next/headers';
import { KitchensView } from './view';
import { requireStaff } from '@/lib/auth';
import { sha256 } from '@/lib/crypto';
import { isStopped } from '@/lib/billing';
import { db } from '@/lib/db';
import { instant, local } from '@/lib/hours';
import { groupKitchens, kitchenBase } from '@/lib/platform';

export const metadata = { title: 'Kitchens' };
export default async function Kitchens() {
  const { tenant } = await requireStaff('OWNER');
  const rows = await groupKitchens(sha256((await cookies()).get('staff')?.value ?? ''), instant(local(new Date()).date, 0));
  const unpaid = new Set((await db.tenant.findMany({ where: { id: { in: rows.map((k) => k.id) } } })).filter((t) => isStopped(t)).map((t) => t.id));
  return <KitchensView base={kitchenBase()} kitchens={rows.map((k) => ({ id: k.id, name: k.name, host: k.host, state: k.state, paused: k.paused, unpaid: unpaid.has(k.id), orders: Number(k.orders), cents: Number(k.cents), till: Number(k.till), waiting: Number(k.waiting), low: Number(k.low), meals: Number(k.meals), here: k.id === tenant.id }))} />;
}
