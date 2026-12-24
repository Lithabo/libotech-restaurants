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
      <header className="sticky top-0 z-20 flex h-[73px] items-center justify-between gap-4 bg-surface px-4 text-ink sm:px-8 lg:px-10">
        <a href="/" className="title truncate text-2xl [font-stretch:115%]">{t.name}</a>
        <nav aria-label="Main" className="flex shrink-0 gap-1 font-bold sm:gap-4">
          <a href="/#menu" className="inline-flex min-h-11 items-center px-2 underline-offset-4 hover:underline">Menu</a>
          <a href="/account" className="inline-flex min-h-11 items-center px-2 underline-offset-4 hover:underline">{customer ? 'Your orders' : 'Sign in'}</a>
        </nav>
      </header>
      <main id="main">{children}</main>
      <footer className="flex flex-wrap items-center justify-between gap-x-10 gap-y-3 bg-surface px-4 pt-8 pb-28 text-ink sm:px-8 lg:px-10 lg:pb-8">
        <address className="not-italic">{t.name}, {t.address}. Call <a className="font-bold underline" href={`tel:${t.phone.replace(/\s/g, '')}`}>{t.phone}</a></address>
        <p>Built by LiboTech</p>
      </footer>
    </CartProvider>
  );
}
