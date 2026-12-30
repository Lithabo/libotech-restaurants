import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { db } from './db';
import { newKitchenHost } from './platform-host';

/** Finds the restaurant from the web address the visitor used. */
export const findTenant = cache(async () => {
  const h = await headers();
  const host = (h.get('host') ?? '').split(':')[0]!.toLowerCase();
  // A form that was open on an old address when the kitchens moved is still sent there.
  const moved = newKitchenHost(host);
  const domain = (await db.domain.findUnique({ where: { host } })) ?? (moved ? await db.domain.findUnique({ where: { host: moved } }) : null);
  if (domain) return db.tenant.findUnique({ where: { id: domain.tenantId } });
  const fallback = process.env.DEFAULT_TENANT;
  if (fallback && ['localhost', '127.0.0.1'].includes(host)) return db.tenant.findUnique({ where: { slug: fallback } });
  return null;
});

export async function getTenant() {
  return (await findTenant()) ?? notFound();
}

export type Tenant = NonNullable<Awaited<ReturnType<typeof findTenant>>>;

export async function siteUrl() {
  const h = await headers();
  const host = h.get('host') ?? 'localhost';
  const proto = h.get('x-forwarded-proto') ?? (/^(localhost|127\.|.*\.localhost)/.test(host) ? 'http' : 'https');
  return `${proto}://${host}`;
}

/** Customers sign in with a code we email them, so without an email service there is nothing to sign in with. */
export const canSignIn = () => demoMode() || !!process.env.RESEND_API_KEY;
export const demoMode = () => process.env.DEMO_MODE === '1';
