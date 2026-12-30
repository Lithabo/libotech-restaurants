import { ForgotForm } from '@/components/sign-in';
import { getTenant } from '@/lib/tenant';
import { forgot } from '../actions';
import { SignInShell } from '../login/shell';

export const metadata = { title: 'Forgot password', robots: { index: false } };
export default async function Forgot() {
  return <SignInShell t={await getTenant()} title="Forgot password" text="Type the email you sign in with. We send you a link to choose a new password."><ForgotForm action={forgot} back="/admin/login" /></SignInShell>;
}
