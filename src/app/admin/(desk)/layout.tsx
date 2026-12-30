import Link from 'next/link';
import type { Metadata } from 'next';
import { AdminNav, PauseButton } from '@/components/admin';
import { Icon } from '@/components/icons';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { isPractice, keepPractising } from '@/lib/practice';
import { openState } from '@/lib/shop';
import { logout } from '../actions';

export const metadata: Metadata = { robots: { index: false }, manifest: '/api/staff-app' };

export default async function Desk({ children }: { children: React.ReactNode }) {
  const { tenant, staff } = await requireStaff();
  const practice = isPractice(tenant);
  if (practice) await keepPractising(tenant);
  const boss = staff.role === 'OWNER' || staff.role === 'MANAGER', cook = boss || staff.role === 'KITCHEN';
  const { fresh, asks, state } = await withTenant(tenant.id, async (tx) => ({ fresh: staff.role === 'DRIVER' ? 0 : await tx.order.count({ where: { status: 'RECEIVED' } }), asks: boss ? await tx.cateringRequest.count({ where: { done: false } }) : 0, state: await openState(tx, tenant) }));
  const links: [string, string, number?][] = boss ? [['/admin', 'Today'], ['/admin/orders', 'Orders', fresh]] : [['/admin', staff.role === 'DRIVER' ? 'Deliveries' : 'Orders', fresh]];
  if (boss || staff.role === 'CASHIER') links.push(['/admin/till', 'Till']);
  if (boss) links.push(['/admin/catering', 'Catering', asks]);
  if (cook) links.push(['/admin/menu', 'Menu'], ['/admin/stock', 'Stock']);
  if (boss) links.push(['/admin/sales', 'Sales'], ['/admin/customers', 'Customers'], ['/admin/promotions', 'Promotions'], ['/admin/hours', 'Hours']);
  if (staff.role === 'OWNER') links.push(['/admin/whatsapp', 'WhatsApp'], ['/admin/payments', 'Payments'], ['/admin/people', 'People'], ['/admin/kitchens', 'Kitchens']);
  links.push(['/admin/settings', 'Settings']);
  const left = tenant.trialEndsAt ? Math.ceil((tenant.trialEndsAt.getTime() - Date.now()) / 86_400_000) : null;
  const notice = practice ? 'This is a practice kitchen. The customers, orders and sales are made up, so try anything.'
    : tenant.state === 'PENDING' ? 'The Takeaway Pro team is checking your kitchen. Set up your menu, people and stock now. Orders switch on once it is approved.'
    : tenant.state === 'SUSPENDED' ? 'The Takeaway Pro team has switched this kitchen off, so it cannot take orders. Contact the Takeaway Pro team to switch it back on.'
    : staff.role === 'OWNER' && left !== null && left <= 5 ? (left > 0 ? `Your free trial ends in ${left} ${left === 1 ? 'day' : 'days'}. The Takeaway Pro team will contact you about your plan.` : 'Your free trial has ended. Contact the Takeaway Pro team to choose your plan.') : '';
  return (
    <div data-theme="desk" data-brand={tenant.theme} className="desk min-h-dvh font-body text-ink">
      <header className="site-header desk-bar">
        <Link href="/admin" className="desk-name title">
          {tenant.logoImageId ? <img src={`/media/${tenant.logoImageId}`} alt="" className="desk-mark" /> : <span aria-hidden className="desk-mark">{tenant.name[0]}</span>}
          <span>{tenant.name}<span className="mt-1 hidden font-body text-sm font-medium tracking-normal text-white/75 [font-stretch:100%] xl:block">{practice ? 'Practice kitchen' : state.short}</span></span>
        </Link>
        <AdminNav links={links} />
        <div className="desk-acts">
          <a href="/" target="_blank" className="desk-out max-xl:hidden"><Icon name="Website" />Your website</a>
          {cook && tenant.state === 'ACTIVE' && <div className="xl:grid xl:py-2"><PauseButton paused={tenant.paused} /></div>}
          <div className="flex items-center justify-between gap-2 xl:mt-2 xl:border-t xl:border-white/15 xl:pt-3">
            <span className="hidden min-w-0 items-center gap-2.5 pl-2 xl:flex"><span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15 font-bold">{staff.name[0]}</span><span className="min-w-0 leading-tight"><strong className="block truncate">{staff.name}</strong><span className="text-sm text-white/75">{staff.role[0] + staff.role.slice(1).toLowerCase()}</span></span></span>
            <form action={logout}><button className="desk-out" title="Sign out"><Icon name="Out" /><span className="sr-only">Sign out</span></button></form>
          </div>
        </div>
      </header>
      <div className="desk-sheet">
        {notice && <p role="status" className={practice ? 'px-5 pt-4 text-center font-medium text-muted' : 'mx-4 mt-4 rounded-[20px] bg-[#fcd95b] px-5 py-4 text-lg font-semibold sm:mx-8'}>{notice}</p>}
        <main className="mx-auto max-w-[1500px] px-4 pt-6 pb-16 sm:px-8 xl:pt-9">{children}</main>
      </div>
    </div>
  );
}
