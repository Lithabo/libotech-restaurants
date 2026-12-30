'use server';
import { z } from 'zod';
import { requireStaff } from '@/lib/auth';
import { sendSoon } from '@/lib/after-order';
import { allow, audit, withTenant } from '@/lib/db';
import { form, text, type Result } from '@/lib/form';
import { local } from '@/lib/hours';
import { UserError } from '@/lib/pricing';
import { Phone, type PhoneInput } from '@/lib/push';
import { dayDue, times, writeSummary } from '@/lib/summary';

export async function saveSummary(_: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER');
  return form(async () => {
    const on = f.get('on') === 'on', at = Number(text(f, 'at'));
    const email = z.union([z.literal(''), z.email('Enter an email address like name@example.com, or leave it empty.')]).parse(text(f, 'email').toLowerCase());
    if (!times.some(([m]) => m === at)) throw new UserError('Choose a time from the list.');
    // Counting the last day as sent means switching it on never sends an old one.
    await withTenant(tenant.id, async (tx) => {
      await tx.tenant.update({ where: { id: tenant.id }, data: { summaryEmail: email, summaryAt: on ? at : null, ...(on && tenant.summaryAt !== at ? { summarySent: dayDue(at, new Date()) } : {}) } });
      await audit(tx, tenant.id, staff.name, on ? 'Switched on the daily summary' : 'Switched off the daily summary', on ? times.find(([m]) => m === at)![1] : '');
    });
    return on ? 'Saved. Your summary comes every day you are open' : 'The daily summary is off';
  });
}

/** Sends today so far to the owner's email and to the phones this person switched on. */
export async function sendSummaryNow(_: Result, _f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER');
  return form(async () => {
    if (!(await allow(`summary:${tenant.id}`, 6, 3600))) throw new UserError('You have sent a few already. Try again in an hour.');
    const now = new Date();
    if (!(await withTenant(tenant.id, (tx) => writeSummary(tx, tenant, local(now).date, now, staff.id)))) throw new UserError('First add an email address or switch on this phone.');
    sendSoon(tenant.id);
    return 'On its way';
  }, false);
}

export async function watchSummary(input: PhoneInput): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER');
  const p = Phone.safeParse(input);
  if (!p.success) return { error: 'This phone cannot get alerts from us.' };
  return form(async () => {
    const { endpoint, keys } = p.data;
    await withTenant(tenant.id, async (tx) => {
      if ((await tx.pushSub.count({ where: { staffId: staff.id, endpoint: { not: endpoint } } })) >= 5) await tx.pushSub.deleteMany({ where: { staffId: staff.id } });
      await tx.pushSub.upsert({ where: { staffId_endpoint: { staffId: staff.id, endpoint } }, create: { tenantId: tenant.id, staffId: staff.id, endpoint, ...keys }, update: keys });
    });
    return 'Alerts on this phone are on';
  });
}
export async function unwatchSummary(endpoint: string): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER');
  return form(async () => { await withTenant(tenant.id, (tx) => tx.pushSub.deleteMany({ where: { staffId: staff.id, endpoint: String(endpoint) } })); return 'Alerts on this phone are off'; });
}
