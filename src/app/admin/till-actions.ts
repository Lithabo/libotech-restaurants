'use server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { requireStaff } from '@/lib/auth';
import { checkPassword, sha256, token } from '@/lib/crypto';
import { allow, audit, forgive, withTenant } from '@/lib/db';
import { form, type Result } from '@/lib/form';
import { rand } from '@/lib/format';
import { closeShift, placeSale, type Sale } from '@/lib/till';

const TILL = ['OWNER', 'MANAGER', 'CASHIER'] as const;
const money = z.number().int().min(0).max(10_000_000);

/** The person whose PIN unlocked this till, if their drawer is still open. */
async function shiftHere(tenantId: string) {
  const t = (await cookies()).get('till')?.value;
  if (!t) return null;
  const s = await withTenant(tenantId, (tx) => tx.shift.findUnique({ where: { sessionHash: sha256(t) }, include: { staff: true } }));
  return s && !s.closedAt && s.staff.active ? s : null;
}
export async function openShiftHere() {
  const { tenant } = await requireStaff(...TILL);
  const s = await shiftHere(tenant.id);
  return s && { id: s.id, name: s.staff.name, floatCents: s.floatCents };
}

/** Unlocks the till. Someone starting their day is asked what cash is in the drawer first. */
export async function enterPin(staffId: string, pin: string, floatCents?: number): Promise<{ error?: string; needsFloat?: boolean }> {
  const { tenant } = await requireStaff(...TILL);
  const limit = `pin:${tenant.id}:${String(staffId).slice(0, 40)}`;
  if (!(await allow(limit, 6, 600))) return { error: 'Too many wrong PINs. Wait 10 minutes, or ask the owner for a new PIN.' };
  const person = await withTenant(tenant.id, (tx) => tx.staffUser.findFirst({ where: { id: String(staffId), active: true, role: { in: [...TILL] } }, include: { shifts: { where: { closedAt: null } } } }));
  if (!person?.pinHash || !(await checkPassword(String(pin), person.pinHash))) return { error: 'That PIN is not right.' };
  await forgive(limit);
  const open = person.shifts[0];
  if (!open && floatCents === undefined) return { needsFloat: true };
  const t = token(32);
  const sessionHash = sha256(t);
  const r = await form(async () => {
    await withTenant(tenant.id, async (tx) => {
      if (open) { await tx.shift.update({ where: { id: open.id }, data: { sessionHash } }); return; }
      const start = money.parse(floatCents);
      await tx.shift.create({ data: { tenantId: tenant.id, staffId: person.id, floatCents: start, sessionHash } });
      await audit(tx, tenant.id, person.name, 'Opened a till', `Started with ${rand(start)}`);
    });
    return '';
  });
  if (r.error) return r;
  (await cookies()).set('till', t, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production' && process.env.DEMO_MODE !== '1', path: '/admin', maxAge: 16 * 3600 });
  return {};
}

export async function lockTill(): Promise<Result> {
  const { tenant } = await requireStaff(...TILL);
  return form(async () => {
    const s = await shiftHere(tenant.id);
    if (s) await withTenant(tenant.id, (tx) => tx.shift.update({ where: { id: s.id }, data: { sessionHash: null } }));
    (await cookies()).delete({ name: 'till', path: '/admin' });
    return '';
  });
}

const SaleShape = z.object({
  key: z.uuid(), name: z.string().max(60), table: z.string().max(20), method: z.enum(['cash', 'card']), tenderedCents: money.optional(),
  lines: z.array(z.object({ itemId: z.string().max(40), optionIds: z.array(z.string().max(40)).max(40), qty: z.number().int(), note: z.string().max(140).default('') })).max(60),
});
export type SaleResult = { error: string } | { number: number; totalCents: number; changeCents: number };
export async function sell(sale: Sale): Promise<SaleResult> {
  const { tenant } = await requireStaff(...TILL);
  const s = await shiftHere(tenant.id);
  if (!s) return { error: 'The till is locked. Enter your PIN to carry on.' };
  let done: SaleResult = { error: '' };
  const r = await form(async () => { done = await placeSale(tenant.id, s, SaleShape.parse(sale)); return ''; });
  return r.error ? { error: r.error } : done;
}

export type CashUp = { error: string } | { floatCents: number; cashCents: number; cardCents: number; sales: number; expectedCents: number; countedCents: number; differenceCents: number };
export async function cashUp(countedCents: number): Promise<CashUp> {
  const { tenant } = await requireStaff(...TILL);
  const s = await shiftHere(tenant.id);
  if (!s) return { error: 'The till is locked. Enter your PIN to cash up.' };
  let done: CashUp = { error: '' };
  const r = await form(async () => {
    done = await closeShift(tenant.id, s.id, money.parse(countedCents, { error: () => 'Enter the cash you counted.' }));
    const d = done as Exclude<CashUp, { error: string }>;
    await withTenant(tenant.id, (tx) => audit(tx, tenant.id, s.staff.name, 'Cashed up', d.differenceCents ? `${rand(Math.abs(d.differenceCents))} ${d.differenceCents < 0 ? 'short' : 'over'}` : 'Balanced'));
    return '';
    // No refresh here, or the result would vanish before anyone reads it. The closed shift ends the sign-in by itself.
  }, false);
  return r.error ? { error: r.error } : done;
}
