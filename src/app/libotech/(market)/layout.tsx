import type { Metadata } from 'next';
import Link from 'next/link';
import { ToTop } from '@/components/to-top';
import { siteUrl } from '@/lib/tenant';
import { BasketLink } from '../market-bits';

const about = 'Order from takeaways and home kitchens near you. Pay online, and the kitchen delivers.';
export async function generateMetadata(): Promise<Metadata> {
  return { metadataBase: new URL(await siteUrl()), title: { default: 'Takeaway Pro: order from kitchens near you', template: '%s, Takeaway Pro' }, description: about, openGraph: { title: 'Takeaway Pro', description: about, siteName: 'Takeaway Pro', locale: 'en_ZA', type: 'website', images: [{ url: '/kitchens/share.jpg', width: 1200, height: 630 }] } };
}
const nav = 'inline-flex min-h-11 items-center px-3 font-semibold whitespace-nowrap underline-offset-8 hover:underline';

export default function Market({ children }: { children: React.ReactNode }) {
  const foot = 'inline-flex min-h-11 items-center underline-offset-4 hover:underline';
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-surface focus:p-4 focus:text-ink">Skip to the content</a>
      <header className="site-header sticky top-3 z-20 -mb-20 h-20 px-3 sm:top-4 sm:px-6"><div className="mx-auto flex min-h-16 max-w-[1320px] items-center justify-between gap-x-2 rounded-full bg-surface py-2 pr-2 pl-5 text-ink shadow-[0_1px_2px_rgb(12_53_41/0.12),0_18px_40px_-20px_rgb(12_53_41/0.55)] sm:pl-7">
        <Link href="/" className="title text-lg whitespace-nowrap sm:text-xl">Takeaway Pro</Link>
        <nav aria-label="Main" className="flex items-center gap-1 lg:gap-3"><Link href="/search" className={`${nav} max-md:hidden`}>Find food</Link><Link href="/sell" className={`${nav} max-md:hidden`}>Sell your food</Link><Link href="/orders" className={nav}>Your orders</Link><BasketLink /></nav>
      </div></header>
      <main id="main" className="min-h-[70dvh]">{children}</main>
      <footer className="mt-16 rounded-t-[36px] bg-hero text-onhero lg:rounded-t-[56px]"><div className="mx-auto flex max-w-[1320px] flex-col gap-10 px-5 pt-14 pb-28 sm:px-8 lg:pb-12">
        <div className="grid gap-9 sm:grid-cols-3"><p className="title text-2xl">Takeaway Pro</p>
          <nav aria-label="Order" className="flex flex-col items-start"><Link href="/search" className={foot}>Find food</Link><Link href="/basket" className={foot}>Basket</Link><Link href="/orders" className={foot}>Your orders</Link></nav>
          <nav aria-label="More" className="flex flex-col items-start"><Link href="/sell" className={foot}>Sell your food here</Link><Link href="/sell#signin" className={foot}>Kitchen sign-in</Link><Link href="/privacy" className={foot}>Privacy</Link></nav></div>
        <p className="border-t border-onhero/25 pt-6">© 2017 Lithabo Holdings. Developed by LiboTech.</p>
      </div></footer>
      <ToTop />
    </>
  );
}
