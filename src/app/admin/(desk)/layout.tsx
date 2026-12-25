import Link from 'next/link';
import type { Metadata } from 'next';
import { AdminNav, PauseButton } from '@/components/admin';
import { requireStaff } from '@/lib/auth';
import { logout } from '../actions';

export const metadata: Metadata = { robots: { index: false } };

export default async function Desk({ children }: { children: React.ReactNode }) {
  const { tenant, staff } = await requireStaff();
  const links: [string, string][] = [['/admin', 'Orders'], ['/admin/menu', 'Menu']];
  if (staff.role !== 'KITCHEN') links.push(['/admin/sales', 'Sales'], ['/admin/promotions', 'Promotions'], ['/admin/customers', 'Customers'], ['/admin/hours', 'Hours']);
  links.push(['/admin/settings', 'Settings']);
  return (
    <div data-theme="desk" className="min-h-dvh bg-page font-body text-ink">
      <header className="site-header sticky top-0 z-20 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-b border-line bg-surface px-4 pt-3 sm:px-8 xl:py-1">
        <Link href="/admin" className="title text-xl [font-stretch:120%]">{tenant.name}</Link>
        <AdminNav links={links} />
        <div className="flex items-center gap-3"><PauseButton paused={tenant.paused} /><form action={logout}><button className="min-h-11 px-2 font-bold underline">Sign out</button></form></div>
      </header>
      <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-8">{children}</main>
    </div>
  );
}
