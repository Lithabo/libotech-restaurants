import { cookies } from 'next/headers';
import { KitchensView } from './view';
import { requireStaff } from '@/lib/auth';
import { sha256 } from '@/lib/crypto';
import { instant, local } from '@/lib/hours';
import { groupKitchens, kitchenBase } from '@/lib/platform';

export const metadata = { title: 'Kitchens' };
export default async function Kitchens() {
  const { tenant } = await requireStaff('OWNER');
  const rows = await groupKitchens(sha256((await cookies()).get('staff')?.value ?? ''), instant(local(new Date()).date, 0));
  return <KitchensView base={kitchenBase()} kitchens={rows.map((k) => ({ id: k.id, name: k.name, host: k.host, state: k.state, paused: k.paused, orders: Number(k.orders), cents: Number(k.cents), till: Number(k.till), waiting: Number(k.waiting), low: Number(k.low), meals: Number(k.meals), here: k.id === tenant.id }))} />;
}
