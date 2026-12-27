'use server';
import { z } from 'zod';
import { requireStaff } from '@/lib/auth';
import { hashPassword, token } from '@/lib/crypto';
import { audit, withTenant } from '@/lib/db';
import { form, text, type Result } from '@/lib/form';
import { UserError } from '@/lib/pricing';

const Pin = z.string().regex(/^\d{4}$/, 'A PIN has 4 digits.').refine((p) => !/^(\d)\1{3}$/.test(p) && !['1234', '4321', '0123'].includes(p), 'Choose a PIN that is harder to guess.');

export async function addPerson(_: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER');
  return form(async () => {
    const name = z.string().min(2, 'Enter their name.').max(60).parse(text(f, 'name'));
    const role = z.enum(['OWNER', 'MANAGER', 'KITCHEN', 'CASHIER', 'DRIVER']).parse(text(f, 'role'));
    const email = text(f, 'email') ? z.email('Enter an email address like name@example.com.').parse(text(f, 'email').toLowerCase()) : null;
    const pin = text(f, 'pin') ? Pin.parse(text(f, 'pin')) : null;
    const till = ['OWNER', 'MANAGER', 'CASHIER'].includes(role);
    if (pin && !till) throw new UserError('Only cashiers, managers and owners use a till PIN. Leave it empty.');
    if (!email && !pin) throw new UserError(till ? 'Give them an email to sign in with, a till PIN, or both.' : 'They need an email address to sign in on their phone or the kitchen screen.');
    const password = email ? token(9) : null;
    const [passwordHash, pinHash] = await Promise.all([password && hashPassword(password), pin && hashPassword(pin)]);
    try {
      await withTenant(tenant.id, async (tx) => { await tx.staffUser.create({ data: { tenantId: tenant.id, name, role, email, passwordHash, pinHash } }); await audit(tx, tenant.id, staff.name, 'Added someone', `${name}, ${role.toLowerCase()}`); });
    } catch (e) { if ((e as { code?: string }).code === 'P2002') throw new UserError('Someone with that email already works here.'); throw e; }
    return password ? `${name} can sign in with this first password: ${password}. It is shown once.` : `${name} can use the till with their PIN.`;
  });
}
export async function setPin(id: string, _: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER');
  return form(async () => {
    const pinHash = await hashPassword(Pin.parse(text(f, 'pin')));
    return withTenant(tenant.id, async (tx) => { const s = await tx.staffUser.update({ where: { id }, data: { pinHash } }); await tx.rateLimit.deleteMany({ where: { key: `pin:${tenant.id}:${id}` } }); await audit(tx, tenant.id, staff.name, 'Set a new till PIN', s.name); return `New PIN saved for ${s.name}`; });
  });
}
