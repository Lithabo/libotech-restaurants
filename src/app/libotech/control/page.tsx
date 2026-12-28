import type { Metadata } from 'next';
import Link from 'next/link';
import { ControlView } from './view';
import { adminLogout } from '../actions';
import { Top } from '../top';
import { longDate } from '@/lib/format';
import { addressOf, allKitchens, requireAdmin } from '@/lib/platform';

export const metadata: Metadata = { title: { absolute: 'LiboTech control' }, robots: { index: false } };
export default async function Control() {
  const { session, name } = await requireAdmin();
  const rows = await allKitchens(session);
  const kitchens = await Promise.all(rows.map(async (k) => ({ id: k.id, name: k.name, kind: k.kind, plan: k.plan, state: k.state, site: await addressOf(k.host), address: k.address, phone: k.phone, email: k.email, owner: k.owner, trial: k.trialEndsAt ? Math.ceil((k.trialEndsAt.getTime() - Date.now()) / 86_400_000) : null, joined: longDate(k.createdAt), last: k.lastOrder ? longDate(k.lastOrder) : '', orders: Number(k.orders), cents: Number(k.cents), meals: Number(k.meals), people: Number(k.people) })));
  return <><Top><div className="flex items-center gap-5 pr-4"><Link href="/control/password" className="inline-flex min-h-11 items-center underline">{name}: password</Link><form action={adminLogout}><button className="min-h-11 font-bold underline">Sign out</button></form></div></Top><ControlView kitchens={kitchens} /></>;
}
