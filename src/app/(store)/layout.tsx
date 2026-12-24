import { CartProvider } from '@/components/cart';
import { currentCustomer } from '@/lib/auth';
import { loadMenu } from '@/lib/menu';
import { getTenant } from '@/lib/tenant';

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const t = await getTenant();
  const [menu, customer] = await Promise.all([loadMenu(t.id), currentCustomer()]);
  const modes = [...(t.deliveryEnabled ? ['DELIVERY' as const] : []), ...(t.collectionEnabled ? ['COLLECTION' as const] : [])];
  return (
    <CartProvider shop={t.slug} menu={menu} modes={modes}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-surface focus:p-4 focus:text-ink">Skip to the content</a>
      <header className="sticky top-0 z-20 h-[73px] border-b border-line bg-surface text-ink">
        <div className="mx-auto flex h-full max-w-[1360px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
          <a href="/" className="title truncate text-2xl">{t.name}</a>
          <nav aria-label="Main" className="flex shrink-0 items-center gap-1 font-semibold sm:gap-5">
            <a href="/#menu" className="inline-flex min-h-11 items-center px-2 underline-offset-8 hover:underline">Menu</a>
            <a href="/#visit" className="hidden min-h-11 items-center px-2 underline-offset-8 hover:underline sm:inline-flex">Visit us</a>
            <a href="/account" className="inline-flex min-h-11 items-center gap-2 px-2 underline-offset-8 hover:underline"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><circle cx="10" cy="6.500" r="3.700" /><path d="M2.800 18c.9-3.800 3.700-5.600 7.200-5.600s6.300 1.800 7.200 5.600" /></svg>{customer ? 'Your orders' : 'Sign in'}</a>
          </nav>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="bg-foot pt-12 pb-28 text-onfoot lg:pb-10">
        <div className="mx-auto flex max-w-[1360px] flex-col gap-10 px-5 sm:px-8 lg:px-12">
          <div className="flex flex-wrap justify-between gap-x-16 gap-y-8">
            <p className="title text-3xl">{t.name}</p>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-1 font-semibold">{[['/#menu', 'Menu'], ['/#visit', 'Hours and directions'], ['/account', customer ? 'Your orders' : 'Sign in'], ['/admin', 'Staff']].map(([href, name]) => <a key={href} href={href} className="inline-flex min-h-11 items-center underline-offset-8 hover:underline">{name}</a>)}</nav>
          </div>
          <div className="flex flex-wrap justify-between gap-x-10 gap-y-2 border-t border-onfoot/25 pt-6 text-[15px]"><p>{t.address}. {t.phone}</p><p>Website by LiboTech</p></div>
        </div>
      </footer>
    </CartProvider>
  );
}
