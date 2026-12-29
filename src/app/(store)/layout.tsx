import Link from 'next/link';
import { CartProvider } from '@/components/cart';
import { MainNav, OrderButton, PhoneMenu } from '@/components/header';
import { Logo } from '@/components/logo';
import { currentCustomer } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { rand } from '@/lib/format';
import { loadMenu } from '@/lib/menu';
import { openState } from '@/lib/shop';
import { getTenant } from '@/lib/tenant';

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const t = await getTenant();
  const [menu, customer, now] = await Promise.all([loadMenu(t.id), currentCustomer(), withTenant(t.id, async (tx) => ({ ...(await openState(tx, t)), zones: await tx.deliveryZone.findMany({ orderBy: { feeCents: 'asc' } }) }))]);
  const modes = [...(t.deliveryEnabled ? ['DELIVERY' as const] : []), ...(t.collectionEnabled ? ['COLLECTION' as const] : [])];
  const fee = t.deliveryEnabled ? now.zones[0]?.feeCents ?? null : null;
  const account = customer ? 'Your orders' : 'Sign in';
  const special = menu.some((c) => c.items.some((m) => m.id === t.promoItemId));
  const links: [string, string][] = [['/#menu', 'Menu'], ...(special ? [['/#special', 'Special'] as [string, string]] : []), ...(t.pointValueCents ? [['/#rewards', 'Rewards'] as [string, string]] : []), ['/#visit', 'Visit us']];
  const tel = `tel:${t.phone.replace(/\s/g, '')}`;
  const wide = 'mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12';
  const foot = 'inline-flex min-h-11 items-center underline-offset-8 hover:underline';
  return (
    <CartProvider shop={t.slug} menu={menu} modes={modes}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-surface focus:p-4 focus:text-ink">Skip to the content</a>
      {/* The information row scrolls away. The bar under it floats and stays. */}
      <div className="info bg-strip text-[15px] font-semibold text-white">
        <div className={`${wide} flex min-h-11 items-center justify-between gap-6`}>
          <p className="flex items-center gap-2.5"><span aria-hidden className={`size-2.5 rounded-full ${now.open ? 'bg-[#5fd38d]' : 'bg-[#ffb199]'}`} />{now.short}</p>
          {fee !== null && <Link href="/#visit" className="hidden min-h-11 items-center underline-offset-4 hover:underline lg:inline-flex">Delivery from {rand(fee)}</Link>}
          <p className="hidden md:block">{t.address}</p>
          <a href={tel} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Call {t.phone}</a>
        </div>
      </div>
      <header className="site-header shop-bar bg-bar text-onbar">
        <Link href="/" className="min-w-0 rounded-full"><span className="lg:hidden"><Logo t={t} /></span><span className="hidden lg:block"><Logo t={t} bar /></span></Link>
        <MainNav links={links} />
        <div className="ml-auto flex shrink-0 items-center gap-1 lg:gap-3">
          <Link href="/account" className="navlink max-lg:hidden"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="10" cy="6.500" r="3.700" /><path d="M2.800 18c.9-3.800 3.700-5.600 7.200-5.600s6.300 1.800 7.200 5.600" /></svg>{account}</Link>
          <OrderButton />
          <PhoneMenu links={[...links, ['/account', account]]} foot={now.short}><Logo t={t} /></PhoneMenu>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="rounded-t-[var(--panel)] bg-foot text-onfoot">
        <div className={`${wide} flex flex-col gap-12 pt-14 pb-28 lg:pb-10`}>
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1.4fr]">
            <div className="sm:col-span-2 lg:col-span-1"><Logo t={t} big /></div>
            <nav aria-label="Order" className="flex flex-col items-start"><h2 className="title pb-2 text-lg text-accent">Order</h2>{links.slice(0, -1).map(([href, name]) => <Link key={href} href={href} className={foot}>{name}</Link>)}</nav>
            <nav aria-label="Your account" className="flex flex-col items-start"><h2 className="title pb-2 text-lg text-accent">You</h2><Link href="/account" className={foot}>{account}</Link><Link href="/checkout" className={foot}>Your docket</Link><Link href="/admin" className={foot} prefetch={false}>Staff</Link></nav>
            <div className="flex flex-col items-start"><h2 className="title pb-2 text-lg text-accent">Find us</h2><p className="py-2 text-lg">{t.address}</p><a href={tel} className={foot}>{t.phone}</a><Link href="/#visit" className={foot}>Hours and directions</Link></div>
          </div>
          <p className="border-t border-onfoot/25 pt-6">© 2017 Lithabo Holdings. Developed by LiboTech.</p>
        </div>
      </footer>
    </CartProvider>
  );
}
