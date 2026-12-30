import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { sha256, token } from './crypto';
import { withTenant } from './db';
import { getTenant } from './tenant';
import type { StaffRole } from '@/generated/prisma/enums';

const DAY = 86_400_000;
const opts = (days?: number) => ({ httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production' && process.env.DEMO_MODE !== '1', path: '/', maxAge: days && days * 86_400 });
/** "Stay signed in" lasts 30 days. Without it, a sign-in ends when the browser closes, or after a day. */
export const STAY = 30;

export async function visitorIp() {
  return (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
}

export async function signInStaff(tenantId: string, staffId: string, stay = false) {
  const t = token(32);
  await withTenant(tenantId, async (tx) => {
    await tx.staffSession.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    await tx.staffSession.create({ data: { id: sha256(t), tenantId, staffId, expiresAt: new Date(Date.now() + (stay ? STAY : 1) * DAY) } });
  });
  (await cookies()).set('staff', t, opts(stay ? STAY : undefined));
}
/** Whether this person asked to stay signed in here. */
export async function staysIn(tenantId: string) {
  const s = await withTenant(tenantId, async (tx) => tx.staffSession.findUnique({ where: { id: sha256((await cookies()).get('staff')?.value ?? '') } }));
  return !!s && s.expiresAt.getTime() > Date.now() + DAY;
}

export const currentStaff = cache(async () => {
  const tenant = await getTenant();
  const t = (await cookies()).get('staff')?.value;
  if (!t) return null;
  const s = await withTenant(tenant.id, (tx) => tx.staffSession.findUnique({ where: { id: sha256(t) }, include: { staff: true } }));
  return s && s.expiresAt > new Date() && s.staff.active ? s.staff : null;
});

export async function requireStaff(...roles: StaffRole[]) {
  const tenant = await getTenant();
  const staff = await currentStaff();
  if (!staff) redirect('/admin/login');
  if (roles.length && !roles.includes(staff.role)) redirect('/admin');
  return { tenant, staff };
}

export async function signInCustomer(tenantId: string, customerId: string) {
  const t = token(32);
  await withTenant(tenantId, (tx) => tx.customerSession.create({ data: { id: sha256(t), tenantId, customerId, expiresAt: new Date(Date.now() + 90 * DAY) } }));
  (await cookies()).set('customer', t, opts(90));
}

export const currentCustomer = cache(async () => {
  const tenant = await getTenant();
  const t = (await cookies()).get('customer')?.value;
  if (!t) return null;
  const s = await withTenant(tenant.id, (tx) => tx.customerSession.findUnique({ where: { id: sha256(t) }, include: { customer: true } }));
  return s && s.expiresAt > new Date() ? s.customer : null;
});

export async function signOut(kind: 'staff' | 'customer') {
  const tenant = await getTenant();
  const jar = await cookies();
  const t = jar.get(kind)?.value;
  if (t) await withTenant(tenant.id, async (tx) => { await (kind === 'staff' ? tx.staffSession.deleteMany({ where: { id: sha256(t) } }) : tx.customerSession.deleteMany({ where: { id: sha256(t) } })); });
  jar.delete(kind);
}
