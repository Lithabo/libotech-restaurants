import { ResetForm } from '@/components/sign-in';
import { findReset } from '@/lib/staff-reset';
import { getTenant } from '@/lib/tenant';
import { reset } from '../actions';
import { SignInShell } from '../login/shell';

// The address holds the code, so it is never passed on to another site.
export const metadata = { title: 'New password', robots: { index: false }, referrer: 'no-referrer' as const };
export default async function Reset({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const t = await getTenant(), code = String((await searchParams).code ?? ''), ok = await findReset(t.id, code);
  return <SignInShell t={t} title={ok ? 'New password' : 'This link is finished'} text={ok ? `Choose a new password for ${ok.email}.` : 'You can ask for another one.'}><ResetForm action={reset} code={ok && code} forgot="/admin/forgot" /></SignInShell>;
}
