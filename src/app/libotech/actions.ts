'use server';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { z } from 'zod';
import { visitorIp } from '@/lib/auth';
import { checkPassword, hashPassword } from '@/lib/crypto';
import { allow, db, forgive, withTenant } from '@/lib/db';
import { form, text, type Result } from '@/lib/form';
import { addressOf, kitchenBase, makeSlug, requireAdmin, signInAdmin, signOutAdmin, slugProblem, taken } from '@/lib/platform';
import { kitchenFields } from '@/lib/kitchen-fields';
import { openInvoice, payerOf } from '@/lib/plan-invoice';
import { monthlyCents, plans } from '@/lib/plans';
import { UserError } from '@/lib/pricing';
import { isLook } from '@/lib/samples';
import { alertTeam } from '@/lib/signup-alert';

const DUMMY = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

export async function apply(_: Result, f: FormData): Promise<Result> {
  let slug = '', plan = '';
  const r = await form(async () => {
    const p = z.object({
      ...kitchenFields, password: z.string().min(12, 'Use at least 12 characters for the password. Three random words work well.').max(200),
    }).parse({ ...Object.fromEntries(['name', 'kind', 'plan', 'address', 'owner', 'phone', 'email'].map((k) => [k, text(f, k)])), password: String(f.get('password') ?? '') });
    slug = makeSlug(text(f, 'slug') || p.name); plan = p.plan;
    const bad = slugProblem(slug); if (bad) throw new UserError(bad);
    if (!(await allow(`apply:${await visitorIp()}`, 12, 3600))) throw new UserError('Too many tries. Wait an hour, or contact the Takeaway Pro team.');
    try {
      await db.$queryRaw`SELECT kitchen_apply(${slug}, ${`${slug}.${kitchenBase()}`}, ${p.name}, ${p.kind}, ${p.plan}, ${isLook(text(f, 'theme')) ? text(f, 'theme') : 'docket'}, ${p.address}, ${p.phone}, ${p.email}, ${p.owner}, ${await hashPassword(p.password)})`;
    } catch (e) { if (taken(e)) throw new UserError(`${slug}.${kitchenBase()} is taken. Choose another web address.`); throw e; }
    after(() => alertTeam(p).catch((e) => console.error('The sign-up alert was not sent', e)));
    return '';
  });
  if (!r.error) redirect(`/start?done=${slug}&plan=${plan}`);
  return r;
}

/** Takes a team to its own sign-in page from the web address or kitchen name they typed. */
export async function findKitchen(_: Result, f: FormData): Promise<Result> {
  let host = '';
  const r = await form(async () => {
    const typed = text(f, 'kitchen').toLowerCase().slice(0, 200);
    if (!typed) throw new UserError('Type your kitchen\'s web address or name.');
    if (!(await allow(`find-kitchen:${await visitorIp()}`, 30, 900))) throw new UserError('Too many tries. Wait 15 minutes and try again.');
    const address = typed.replace(/^https?:\/\//, '').split(/[/:?#]/)[0]!.trim();
    const found = await db.domain.findFirst({ where: { host: { in: [address, address.replace(/^www\./, ''), `${makeSlug(typed)}.${kitchenBase()}`] } } });
    if (!found) throw new UserError('We can\'t find that kitchen. Check the web address your customers use. If you are new, tap Start free.');
    host = found.host;
    return '';
  }, false);
  if (!r.error) redirect(`${await addressOf(host)}/admin`);
  return r;
}

export async function adminLogin(_: Result, f: FormData): Promise<Result> {
  const email = text(f, 'email').toLowerCase();
  const limits = [`libotech:${email}`, `libotech-ip:${await visitorIp()}`] as const;
  if (!(await allow(limits[0], 6, 900)) || !(await allow(limits[1], 20, 900))) return { error: 'Too many tries. Wait 15 minutes and try again.' };
  const a = await db.platformAdmin.findUnique({ where: { email } });
  if (!(await checkPassword(String(f.get('password') ?? ''), a?.passwordHash ?? DUMMY)) || !a) return { error: 'That email and password do not match.' };
  await forgive(...limits);
  await signInAdmin(a.id);
  redirect('/control');
}
export async function changeAdminPassword(_: Result, f: FormData): Promise<Result> {
  const { session, id, passwordHash } = await requireAdmin();
  return form(async () => {
    if (!(await allow(`libotech-password:${id}`, 6, 900))) throw new UserError('Too many tries. Wait 15 minutes and try again.');
    if (!(await checkPassword(String(f.get('now') ?? ''), passwordHash))) throw new UserError('That is not your password now.');
    const next = z.string().min(12, 'Use at least 12 characters.').max(200).parse(String(f.get('next') ?? ''));
    await db.$executeRaw`SELECT platform_set_password(${session}, ${await hashPassword(next)})`;
    return 'Password changed. Anywhere else you were signed in is signed out.';
  });
}
export async function adminLogout() { await signOutAdmin(); redirect('/control/login'); }

export async function setKitchen(id: string, state: 'ACTIVE' | 'SUSPENDED' | null, plan: string | null): Promise<Result> {
  const { session } = await requireAdmin();
  return form(async () => {
    if (plan && !plans.some((p) => p.id === plan)) throw new UserError('Choose a plan from the list.');
    await db.$executeRaw`SELECT platform_set_kitchen(${session}, ${id}, ${state}, ${plan})`;
    return plan ? 'Plan changed' : state === 'ACTIVE' ? 'Switched on' : 'Switched off';
  });
}

/** Money that arrived by bank transfer. Adds one month, which also ends a pause. */
export async function recordPayment(id: string, key: string): Promise<Result> {
  const { session } = await requireAdmin();
  return form(async () => {
    if (!/^[\w-]{10,60}$/.test(key)) throw new UserError('Please try again.');
    const t = await db.tenant.findUnique({ where: { id }, select: { id: true, groupId: true, plan: true, state: true } });
    if (!t || t.state === 'PENDING') throw new UserError('Switch this kitchen on first.');
    const payer = await payerOf(t);
    // A second tap must not write next month's invoice.
    const again = await withTenant(payer.id, (tx) => tx.planPayment.count({ where: { reference: `bank-${key}` } }));
    const amount = again ? null : ((await openInvoice(t))?.amountCents ?? monthlyCents(payer.plan));
    await db.$executeRaw`SELECT platform_record_payment(${session}, ${payer.id}, ${key}, ${amount}::int)`;
    return t.state === 'SUSPENDED' ? 'One month added. The kitchen is still switched off, so switch it back on too.' : 'One month added.';
  });
}
