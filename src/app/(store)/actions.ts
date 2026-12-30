'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { currentCustomer, signInCustomer, signOut, visitorIp } from '@/lib/auth';
import { sha256, sameText, sixDigits } from '@/lib/crypto';
import { email, payDemo, phone, startCheckout, voucherFor, type CheckoutInput, type CheckoutResult } from '@/lib/checkout';
import { allow, withTenant } from '@/lib/db';
import { hasCatering } from '@/lib/shop';
import { sendSoon } from '@/lib/after-order';
import { canSignIn, demoMode, getTenant } from '@/lib/tenant';
import { local } from '@/lib/hours';

export async function checkout(input: CheckoutInput): Promise<CheckoutResult> {
  return startCheckout(await getTenant(), input, { base: '', customerId: (await currentCustomer())?.id });
}

export async function tryVoucher(code: string, who: string, subtotalCents: number) {
  return voucherFor(await getTenant(), code, who, subtotalCents);
}

const Catering = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(80), phone,
  date: z.iso.date('Choose the date of your function.'),
  guests: z.coerce.number('Enter how many people.').int().min(1, 'Enter how many people.').max(5000, 'For more than 5 000 people, please call us.'),
  place: z.string().trim().min(2, 'Tell us where the function is.').max(120), message: z.string().trim().max(600),
});
export type CateringState = { error?: string; sent?: { name: string; phone: string; date: string; guests: number; place: string; message: string } };
export async function askCatering(_: CateringState, form: FormData): Promise<CateringState> {
  const t = await getTenant();
  if (!hasCatering(t)) return { error: `Please call ${t.phone} about catering.` };
  const p = Catering.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: p.error.issues[0]!.message };
  if (p.data.date < local(new Date()).date) return { error: 'That date has passed. Choose another one.' };
  if (!(await allow(`catering:${t.id}:${await visitorIp()}`, 6, 3600))) return { error: `You have sent a few requests already. Please call ${t.phone}.` };
  await withTenant(t.id, (tx) => tx.cateringRequest.create({ data: { tenantId: t.id, ...p.data } }));
  return { sent: p.data };
}

export type CodeState = { step: 'email' | 'code'; email: string; error?: string; demoCode?: string };

export async function askForCode(_: CodeState, form: FormData): Promise<CodeState> {
  const t = await getTenant();
  if (!canSignIn()) return { step: 'email', email: '', error: `Signing in is not ready yet. Call ${t.phone} if you need help with an order.` };
  const e = email.safeParse(String(form.get('email') ?? ''));
  if (!e.success) return { step: 'email', email: String(form.get('email') ?? ''), error: e.error.issues[0]!.message };
  if (!(await allow(`code:${t.id}:${e.data}`, 5, 900)) || !(await allow(`code-ip:${t.id}:${await visitorIp()}`, 20, 900))) return { step: 'email', email: e.data, error: 'Too many codes asked for. Wait 15 minutes and try again.' };
  const code = sixDigits();
  await withTenant(t.id, async (tx) => {
    await tx.loginCode.deleteMany({ where: { email: e.data } });
    await tx.loginCode.create({ data: { tenantId: t.id, email: e.data, codeHash: sha256(`${t.id}:${e.data}:${code}`), expiresAt: new Date(Date.now() + 600_000) } });
    await tx.notification.create({ data: { tenantId: t.id, channel: 'email', recipient: e.data, template: 'sign_in_code', payload: { code } } });
  });
  sendSoon(t.id);
  return { step: 'code', email: e.data, demoCode: demoMode() ? code : undefined };
}

export async function useCode(prev: CodeState, form: FormData): Promise<CodeState> {
  const t = await getTenant();
  const code = String(form.get('code') ?? '').replace(/\D/g, '');
  const customer = await withTenant(t.id, async (tx) => {
    // Counting the try first means parallel guesses cannot slip past the limit.
    const hit = await tx.loginCode.updateMany({ where: { email: prev.email, expiresAt: { gt: new Date() }, attempts: { lt: 5 } }, data: { attempts: { increment: 1 } } });
    const row = hit.count ? await tx.loginCode.findFirst({ where: { email: prev.email } }) : null;
    if (!row || !sameText(row.codeHash, sha256(`${t.id}:${prev.email}:${code}`))) return null;
    await tx.loginCode.delete({ where: { id: row.id } });
    return tx.customer.upsert({ where: { tenantId_email: { tenantId: t.id, email: prev.email } }, create: { tenantId: t.id, email: prev.email }, update: {} });
  });
  if (!customer) return { ...prev, error: 'That code is wrong or has expired. Check it, or ask for a new one.' };
  await signInCustomer(t.id, customer.id);
  redirect('/account');
}

export async function leave() {
  await signOut('customer');
  redirect('/');
}

export async function saveDetails(_: { ok?: string; error?: string }, form: FormData) {
  const [t, c] = [await getTenant(), await currentCustomer()];
  if (!c) redirect('/account');
  const p = z.object({ name: z.string().trim().min(2, 'Enter your name.').max(80), phone }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: p.error.issues[0]!.message };
  await withTenant(t.id, (tx) => tx.customer.update({ where: { id: c.id }, data: { ...p.data, marketingOptIn: form.get('marketing') === 'on' } }));
  return { ok: 'Details saved' };
}

export async function demoPay(form: FormData) {
  redirect(await payDemo(await getTenant(), form, ''));
}
