import type { Metadata } from 'next';
import Link from 'next/link';
import { adminLogout } from '../../actions';
import { AdminNav } from '@/components/admin';
import { Icon } from '@/components/icons';
import { requireAdmin } from '@/lib/platform';

export const metadata: Metadata = { title: { absolute: 'Takeaway Pro control' }, robots: { index: false } };
export default async function ControlFrame({ children }: { children: React.ReactNode }) {
  const { name } = await requireAdmin();
  return (
    <div data-theme="desk" className="desk min-h-dvh font-body text-ink">
      <header className="site-header desk-bar">
        <Link href="/control" className="desk-name title"><span aria-hidden className="desk-mark">T</span><span>Takeaway Pro control</span></Link>
        <AdminNav links={[['/control', 'Overview'], ['/control/kitchens', 'Kitchens'], ['/control/new', 'Add a kitchen'], ['/control/password', 'Password']]} />
        <div className="desk-acts"><span className="hidden px-3 pb-1 text-white/80 xl:block">{name}</span><form action={adminLogout}><button className="desk-out w-full"><Icon name="Out" />Sign out</button></form></div>
      </header>
      <div className="desk-sheet"><main className="mx-auto max-w-[1500px] px-4 pt-6 pb-16 sm:px-8 xl:pt-9">{children}</main></div>
    </div>
  );
}
