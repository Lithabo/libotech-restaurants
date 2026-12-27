import Link from 'next/link';
import type { Metadata } from 'next';
import { AdminNav, PauseButton } from '@/components/admin';
import { requireStaff } from '@/lib/auth';
import { logout } from '../actions';

export const metadata: Metadata = { robots: { index: false } };

export default async function Desk({ children }: { children: React.ReactNode }) {
  const { tenant, staff } = await requireStaff();
  const boss = staff.role === 'OWNER' || staff.role === 'MANAGER', cook = boss || staff.role === 'KITCHEN';
  const links: [string, string][] = [['/admin', staff.role === 'DRIVER' ? 'Deliveries' : 'Orders']];
  if (boss || staff.role === 'CASHIER') links.push(['/admin/till', 'Till']);
  if (cook) links.push(['/admin/menu', 'Menu'], ['/admin/stock', 'Stock']);
  if (boss) links.push(['/admin/sales', 'Sales'], ['/admin/promotions', 'Promotions'], ['/admin/customers', 'Customers'], ['/admin/hours', 'Hours']);
  if (staff.role === 'OWNER') links.push(['/admin/people', 'People'], ['/admin/kitchens', 'Kitchens']);
  links.push(['/admin/settings', 'Settings']);
  const left = tenant.trialEndsAt ? Math.ceil((tenant.trialEndsAt.getTime() - Date.now()) / 86_400_000) : null;
  const notice = tenant.state === 'PENDING' ? 'LiboTech is checking your kitchen. Set up your menu, people and stock now. Orders switch on once it is approved.'
    : tenant.state === 'SUSPENDED' ? 'LiboTech has switched this kitchen off, so it cannot take orders. Contact LiboTech to switch it back on.'
    : staff.role === 'OWNER' && left !== null && left <= 5 ? (left > 0 ? `Your free trial ends in ${left} ${left === 1 ? 'day' : 'days'}. LiboTech will contact you about your plan.` : 'Your free trial has ended. Contact LiboTech to choose your plan.') : '';
  return (
    <div data-theme="desk" className="min-h-dvh bg-page font-body text-ink">
      <header className="site-header sticky top-0 z-20 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-b border-line bg-surface px-4 pt-3 sm:px-8 2xl:py-1">
        <Link href="/admin" className="title text-xl [font-stretch:120%]">{tenant.name}</Link>
        <AdminNav links={links} />
        <div className="flex items-center gap-3">{cook && tenant.state === 'ACTIVE' && <PauseButton paused={tenant.paused} />}<form action={logout}><button className="min-h-11 px-2 font-bold underline">Sign out</button></form></div>
      </header>
      {notice && <p role="status" className="bg-[#fce58a] px-4 py-3 text-lg font-bold sm:px-8">{notice}</p>}
      <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-8">{children}</main>
    </div>
  );
}
