'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { z } from 'zod';
import { visitorIp } from '@/lib/auth';
import { checkPassword, hashPassword } from '@/lib/crypto';
import { allow, db, forgive } from '@/lib/db';
import { form, text, type Result } from '@/lib/form';
import { addressOf, kitchenBase, makeSlug, requireAdmin, signInAdmin, signOutAdmin, slugProblem, taken } from '@/lib/platform';
import { kitchenFields } from '@/lib/kitchen-fields';
import { plans } from '@/lib/plans';
import { isPlatform, platformHost } from '@/lib/platform-host';
import { canEmailReset, emailReset, resetCode } from '@/lib/reset';
import { findAdminReset } from '@/lib/staff-reset';
import { demoMode } from '@/lib/tenant';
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
  if (!(await allow(limits[0], 6, 900)) || !(await allow(limits[1], 20, 900))) return { error: 'Too many wrong tries, so sign-in is paused. Wait 15 minutes and try again.' };
  const a = await db.platformAdmin.findUnique({ where: { email } });
  if (!(await checkPassword(String(f.get('password') ?? ''), a?.passwordHash ?? DUMMY)) || !a) return { error: 'That email or password is not right. Tap Show to check what you typed.', link: { href: '/control/forgot', name: 'Forgot password?' } };
  await forgive(...limits);
  await signInAdmin(a.id, f.get('stay') === 'on');
  redirect('/control');
}

export async function adminForgot(_: Result, f: FormData): Promise<Result> {
  const email = text(f, 'email').toLowerCase();
  if (!canEmailReset() && !demoMode()) return { error: 'We cannot send emails right now. Please try again later.' };
  if (!(await allow(`libotech-forgot:${email}`, 4, 3600)) || !(await allow(`forgot-ip:${await visitorIp()}`, 20, 3600))) return { error: 'Too many tries. Wait an hour and try again.' };
  const a = await db.platformAdmin.findUnique({ where: { email } });
  // The link opens on the address they are using, as long as it is one of ours.
  const here = ((await headers()).get('host') ?? '').split(':')[0]!.toLowerCase();
  const url = a && `${await addressOf(isPlatform(here) ? here : platformHost())}/control/reset?code=${resetCode('platform', a)}`;
  if (url && !demoMode()) after(() => emailReset(email, a.name, 'Takeaway Pro staff', url).catch((e) => console.error('The password email was not sent', e)));
  return { ok: 'If that email is used to sign in here, a link is on its way. Check your spam folder too.', ...(url && demoMode() && { link: { href: url, name: 'Practice site: open the link' } }) };
}
export async function adminReset(_: Result, f: FormData): Promise<Result> {
  const r = await form(async () => {
    if (!(await allow(`reset-ip:${await visitorIp()}`, 20, 900))) throw new UserError('Too many tries. Wait 15 minutes and try again.');
    const a = await findAdminReset(text(f, 'code'));
    if (!a) throw new UserError('This link has been used already or is older than an hour. Ask for a new one.');
    const hash = await hashPassword(z.string().min(12, 'Use at least 12 characters. Three random words work well.').max(200).parse(String(f.get('next') ?? '')));
    // The database only lets a signed-in person change a password, and signs out everywhere else.
    await db.$executeRaw`SELECT platform_set_password(${await signInAdmin(a.id)}, ${hash})`;
    await forgive(`libotech:${a.email}`);
    return '';
  }, false);
  if (!r.error) redirect('/control');
  return r;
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
