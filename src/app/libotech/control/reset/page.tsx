import type { Metadata } from 'next';
import { Top } from '../../top';
import { adminReset } from '../../actions';
import { ResetForm } from '@/components/sign-in';
import { findAdminReset } from '@/lib/staff-reset';

// The address holds the code, so it is never passed on to another site.
export const metadata: Metadata = { title: { absolute: 'New password' }, robots: { index: false }, referrer: 'no-referrer' };
export default async function Reset({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const code = String((await searchParams).code ?? ''), ok = await findAdminReset(code);
  return <><Top /><main className="mx-auto flex max-w-md flex-col gap-5 px-5 pt-36 pb-16"><h1 className="title text-4xl">{ok ? 'New password' : 'This link is finished'}</h1>{ok && <p>Choose a new password for {ok.email}.</p>}<ResetForm action={adminReset} code={ok && code} forgot="/control/forgot" /></main></>;
}
