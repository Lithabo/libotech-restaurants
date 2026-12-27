'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { visitorIp } from '@/lib/auth';
import { checkPassword, hashPassword } from '@/lib/crypto';
import { allow, db, forgive } from '@/lib/db';
import { form, text, type Result } from '@/lib/form';
import { kitchenBase, makeSlug, requireAdmin, signInAdmin, signOutAdmin, slugProblem, taken } from '@/lib/platform';
import { kinds, plans } from '@/lib/plans';
import { UserError } from '@/lib/pricing';

const DUMMY = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

export async function apply(_: Result, f: FormData): Promise<Result> {
  let slug = '';
  const r = await form(async () => {
    const p = z.object({
      name: z.string().min(2, 'Enter the name of your kitchen.').max(60), kind: z.enum(kinds as [string, ...string[]], 'Choose what kind of kitchen it is.'), plan: z.enum(plans.map((x) => x.id) as [string, ...string[]], 'Choose how many kitchens you have.'),
      address: z.string().min(3, 'Enter the area or street address.').max(160), owner: z.string().min(2, 'Enter your name.').max(60),
      phone: z.string().transform((s) => s.replace(/[\s()-]/g, '')).pipe(z.string().regex(/^(\+27|0)\d{9}$/, 'Enter a phone number like 082 123 4567.')),
      email: z.email('Enter an email address like name@example.com.').transform((s) => s.toLowerCase()), password: z.string().min(12, 'Use at least 12 characters for the password. Three random words work well.').max(200),
    }).parse({ ...Object.fromEntries(['name', 'kind', 'plan', 'address', 'owner', 'phone', 'email'].map((k) => [k, text(f, k)])), password: String(f.get('password') ?? '') });
    slug = makeSlug(text(f, 'slug') || p.name);
    const bad = slugProblem(slug); if (bad) throw new UserError(bad);
    if (!(await allow(`apply:${await visitorIp()}`, 12, 3600))) throw new UserError('Too many tries. Wait an hour, or contact LiboTech.');
    try {
      await db.$queryRaw`SELECT kitchen_apply(${slug}, ${`${slug}.${kitchenBase()}`}, ${p.name}, ${p.kind}, ${p.plan}, ${text(f, 'theme') === 'wall' ? 'wall' : 'docket'}, ${p.address}, ${p.phone}, ${p.email}, ${p.owner}, ${await hashPassword(p.password)})`;
    } catch (e) { if (taken(e)) throw new UserError(`${slug}.${kitchenBase()} is taken. Choose another web address.`); throw e; }
    return '';
  });
  if (!r.error) redirect(`/start?done=${slug}`);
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
