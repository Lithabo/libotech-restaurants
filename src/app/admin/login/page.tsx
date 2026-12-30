import { redirect } from 'next/navigation';
import { SignInForm } from '@/components/sign-in';
import { currentStaff } from '@/lib/auth';
import { isPractice, keepPractising } from '@/lib/practice';
import { getTenant } from '@/lib/tenant';
import { login } from '../actions';
import { SignInShell } from './shell';

export const metadata = { title: 'Staff sign-in', robots: { index: false } };
export const maxDuration = 60;

export default async function Login() {
  const t = await getTenant();
  if (await currentStaff()) redirect('/admin');
  if (isPractice(t)) await keepPractising(t);
  return <SignInShell t={t} title="Staff sign-in" text="Orders, till, menu and sales in one place."><SignInForm action={login} forgot="/admin/forgot" /></SignInShell>;
}
