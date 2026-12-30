import 'server-only';
import { randomUUID } from 'node:crypto';
import { platformHost } from './platform-host';
import { standing } from './billing';
import { db, withTenant } from './db';
import { longDate } from './format';
import { local } from './hours';
import { invoicePdf } from './invoice-pdf';
import { monthlyCents, planName } from './plans';
import type { PlanInvoice } from '@/generated/prisma/client';
import type { Tenant } from './tenant';

/** The kitchens that one price covers, oldest first. The first one holds the payments and invoices. Same rule as plan_account in migration 0014. */
export async function accountOf(t: Pick<Tenant, 'id' | 'groupId'>): Promise<Tenant[]> {
  const all = await db.tenant.findMany({ where: t.groupId ? { OR: [{ id: t.id }, { groupId: t.groupId, state: { not: 'PENDING' } }] } : { id: t.id }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
  return all.sort((a, b) => Number(a.state === 'PENDING') - Number(b.state === 'PENDING'));
}
export const payerOf = async (t: Pick<Tenant, 'id' | 'groupId'>) => (await accountOf(t))[0]!;
export const hostOf = async (id: string) => (await db.domain.findFirst({ where: { tenantId: id }, orderBy: { host: 'asc' } }))?.host ?? '';

const waiting = { paidAt: null, voidedAt: null };
/** The invoice for the month that is due next. Written once, then the same one comes back until it is paid. Null when there is no date or no fixed price. */
export async function openInvoice(t: Pick<Tenant, 'id' | 'groupId'>, now = new Date()): Promise<PlanInvoice | null> {
  const account = await accountOf(t), payer = account[0]!, { due } = standing(payer, now), price = monthlyCents(payer.plan);
  if (!due) return null;
  return withTenant(payer.id, async (tx) => {
    const old = await tx.planInvoice.findFirst({ where: waiting });
    if (old && old.plan === payer.plan) {
      if (old.dueAt.getTime() !== due.getTime()) await tx.$executeRaw`UPDATE "PlanInvoice" SET "dueAt" = ${due}::timestamptz AT TIME ZONE 'UTC' WHERE "id" = ${old.id}`;
      return { ...old, dueAt: due };
    }
    // Another plan is another amount, so the old invoice is cancelled and never changed.
    if (old) await tx.$executeRaw`UPDATE "PlanInvoice" SET "voidedAt" = now() AT TIME ZONE 'UTC' WHERE "id" = ${old.id}`;
    if (!price) return null;
    const owner = await tx.staffUser.findFirst({ where: { role: 'OWNER', active: true }, orderBy: { name: 'asc' }, select: { name: true, email: true } });
    const billTo = { name: payer.name, lines: [owner && `Attn: ${owner.name}`, payer.address, [owner?.email ?? payer.email, payer.phone].filter(Boolean).join(' · ')].filter(Boolean) };
    const number = `TP-${local(now).date.slice(0, 4)}-${randomUUID().slice(0, 8).toUpperCase()}`, covers = account.length > 1 ? account.map((k) => k.name).join(', ') : '';
    // Plain SQL, because the app has no right to set the columns that say an invoice is paid.
    await tx.$executeRaw`INSERT INTO "PlanInvoice" ("id", "tenantId", "number", "plan", "planName", "amountCents", "billTo", "covers", "dueAt")
      VALUES (${randomUUID()}, ${payer.id}, ${number}, ${payer.plan}, ${planName(payer.plan)}, ${price}, ${JSON.stringify(billTo)}::jsonb, ${covers}, ${due}::timestamptz AT TIME ZONE 'UTC') ON CONFLICT DO NOTHING`;
    return tx.planInvoice.findFirst({ where: waiting });
  });
}

/** The bank account to pay into, one "Name: value" on each line of PLATFORM_BANK_DETAILS. It is not in the code, because this code is public. */
const pairs = (v = '') => v.replace(/\\n/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean)
  .map((l): [string, string] => { const at = l.indexOf(':'); return at < 0 ? ['', l] : [l.slice(0, at).trim(), l.slice(at + 1).trim()]; });

export const bankLines = () => pairs(process.env.PLATFORM_BANK_DETAILS);
/** Where owners find their plan page. It is on our own address, and sends them on to their kitchen's. */
export const planLink = (slug: string) => `https://${platformHost()}/plan/${slug}`;

const day = (d: Date) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Johannesburg' }).format(d);
const money = (cents: number) => new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR' }).format(cents / 100);
export const invoiceState = (i: Pick<PlanInvoice, 'paidAt' | 'voidedAt' | 'dueAt'>, now = new Date()) =>
  i.voidedAt ? { label: 'Cancelled', tone: 'neutral' as const } : i.paidAt ? { label: 'Paid', tone: 'good' as const } : local(now).date > local(i.dueAt).date ? { label: 'Overdue', tone: 'bad' as const } : { label: 'Awaiting payment', tone: 'info' as const };

/** The invoices of this kitchen's account, newest first. */
export const invoicesOf = (payerId: string) => withTenant(payerId, (tx) => tx.planInvoice.findMany({ where: { voidedAt: null }, orderBy: { issuedAt: 'desc' }, take: 24 }));

/** Draws the invoice as it stands now, so a copy that is downloaded after paying says "Paid". */
export async function invoiceFile(payerId: string, id: string, card: boolean): Promise<{ filename: string; pdf: Buffer } | null> {
  const i = await withTenant(payerId, (tx) => tx.planInvoice.findFirst({ where: { id } }));
  if (!i) return null;
  const { slug } = await db.tenant.findUniqueOrThrow({ where: { id: payerId }, select: { slug: true } });
  const pdf = await invoicePdf({
    number: i.number, status: invoiceState(i), issued: day(i.issuedAt), due: day(i.dueAt), amount: money(i.amountCents), paid: i.paidAt && day(i.paidAt),
    billTo: i.billTo as { name: string; lines: string[] }, plan: i.planName, business: pairs(process.env.PLATFORM_BUSINESS_DETAILS), title: `${i.planName} package, one month`,
    detail: [i.until ? `Paid until ${longDate(i.until)}` : `One month from ${longDate(i.dueAt)}`, i.covers && `Covers: ${i.covers}`].filter(Boolean).join('\n'),
    bank: bankLines(), link: planLink(slug), card,
  });
  return { filename: `Takeaway-Pro-${i.number}.pdf`, pdf };
}

export const pdfResponse = (f: Awaited<ReturnType<typeof invoiceFile>>) => f
  ? new Response(new Uint8Array(f.pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${f.filename}"`, 'Cache-Control': 'private, no-store' } })
  : new Response('No such invoice', { status: 404 });
