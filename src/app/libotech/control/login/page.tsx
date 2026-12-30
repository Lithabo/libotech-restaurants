import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Top } from '../../top';
import { adminLogin } from '../../actions';
import { ActionForm } from '@/components/admin';
import { currentAdmin } from '@/lib/platform';

export const metadata: Metadata = { title: { absolute: 'Takeaway Pro staff sign-in' }, robots: { index: false } };
export default async function Login() {
  if (await currentAdmin()) redirect('/control');
  return <><Top /><main className="mx-auto max-w-md px-5 pt-36 pb-16"><h1 className="title pb-6 text-4xl">Takeaway Pro staff</h1><ActionForm action={adminLogin} button="Sign in"><label className="label">Email<input name="email" type="email" required autoComplete="username" className="field" /></label><label className="label">Password<input name="password" type="password" required autoComplete="current-password" className="field" /></label></ActionForm></main></>;
}
