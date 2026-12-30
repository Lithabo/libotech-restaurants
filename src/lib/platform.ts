import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { sha256, token } from './crypto';
import { db } from './db';

/** New kitchens get an address under this, such as mamas.example.co.za. */
export const kitchenBase = () => (process.env.KITCHEN_BASE ?? 'localhost').toLowerCase();

/** The full address of a kitchen, on whatever port and scheme this visitor is using. */
export async function addressOf(host: string) {
  const h = await headers();
  const port = (h.get('host') ?? '').split(':')[1];
  const local = /(^|\.)localhost$/.test(host);
  return `${local ? 'http' : 'https'}://${host}${local && port ? `:${port}` : ''}`;
}

const RESERVED = ['www', 'api', 'admin', 'app', 'mail', 'kitchens', 'control', 'libotech', 'help', 'support', 'status', 'login', 'pay'];
export const makeSlug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
export function slugProblem(slug: string) {
  if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug)) return 'Use 3 to 40 small letters, numbers or dashes for the web address.';
  return RESERVED.includes(slug) ? 'That web address is kept for Takeaway Pro. Choose another one.' : null;
}
export const taken = (e: unknown) => /23505|unique constraint/i.test(`${(e as Error).message} ${JSON.stringify((e as { meta?: unknown }).meta ?? '')}`);

const COOKIE = 'libotech';
export async function signInAdmin(adminId: string) {
  const t = token(32);
  await db.platformSession.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.platformSession.create({ data: { id: sha256(t), adminId, expiresAt: new Date(Date.now() + 7 * 86_400_000) } });
  (await cookies()).set(COOKIE, t, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production' && process.env.DEMO_MODE !== '1', path: '/', maxAge: 7 * 86_400 });
}
export const currentAdmin = cache(async () => {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const s = await db.platformSession.findUnique({ where: { id: sha256(t) }, include: { admin: true } });
  return s && s.expiresAt > new Date() ? { session: s.id, id: s.adminId, name: s.admin.name, passwordHash: s.admin.passwordHash } : null;
});
export async function requireAdmin() {
  return (await currentAdmin()) ?? redirect('/control/login');
}
export async function signOutAdmin() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) await db.platformSession.deleteMany({ where: { id: sha256(t) } });
  jar.delete(COOKIE);
}

export type KitchenRow = { id: string; slug: string; name: string; kind: string; plan: string; state: 'PENDING' | 'ACTIVE' | 'SUSPENDED'; host: string; address: string; phone: string; email: string; owner: string; trialEndsAt: Date | null; paidUntil: Date | null; createdAt: Date; groupId: string | null; orders: bigint; cents: bigint; lastOrder: Date | null; meals: bigint; people: bigint };
export async function allKitchens(session: string): Promise<KitchenRow[]> {
  const rows = await db.$queryRaw<Omit<KitchenRow, 'paidUntil'>[]>`SELECT * FROM platform_kitchens(${session})`;
  const paid = new Map((await db.tenant.findMany({ select: { id: true, paidUntil: true } })).map((t) => [t.id, t.paidUntil]));
  return rows.map((k) => ({ ...k, paidUntil: paid.get(k.id) ?? null }));
}
export type GroupRow = { id: string; name: string; state: KitchenRow['state']; paused: boolean; host: string; orders: bigint; cents: bigint; till: bigint; waiting: bigint; low: bigint; meals: bigint };
export const groupKitchens = (session: string, from: Date) => db.$queryRaw<GroupRow[]>`SELECT * FROM group_kitchens(${session}, ${from.toISOString()}::timestamptz AT TIME ZONE 'UTC')`;
