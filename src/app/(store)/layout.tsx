import { hasAbout } from '@/components/about';
import { CartProvider } from '@/components/cart';
import { StoreFrame } from '@/components/store-frame';
import { currentCustomer } from '@/lib/auth';
import { isStopped } from '@/lib/billing';
import { withTenant } from '@/lib/db';
import { loadMenu } from '@/lib/menu';
import { onWhatsapp, openState } from '@/lib/shop';
import { suggest } from '@/lib/suggest';
import { canSignIn, getTenant } from '@/lib/tenant';

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const t = await getTenant();
  const [menu, customer, now] = await Promise.all([loadMenu(t.id), currentCustomer(), withTenant(t.id, async (tx) => ({ ...(await openState(tx, t)), zones: await tx.deliveryZone.findMany({ orderBy: { feeCents: 'asc' } }), shots: await tx.person.count() }))]);
  // Paused: no menu or docket around the page, but people can still follow an order they already paid for.
  if (isStopped(t)) return <CartProvider shop={t.slug} menu={menu} modes={[]}><main id="main" className="min-h-dvh bg-soft text-ink">{children}</main></CartProvider>;
  const ideas = await withTenant(t.id, (tx) => suggest(tx, t.id, customer?.id));
  return <StoreFrame t={t} menu={menu} now={now} fee={t.deliveryEnabled && !onWhatsapp(t) ? now.zones[0]?.feeCents ?? null : null} about={hasAbout(t, now.shots)} signedIn={!!customer} accounts={canSignIn()} suggest={ideas}>{children}</StoreFrame>;
}
