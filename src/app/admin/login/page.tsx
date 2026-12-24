import { redirect } from 'next/navigation';
import { ActionForm } from '@/components/admin';
import { currentStaff } from '@/lib/auth';
import { getTenant } from '@/lib/tenant';
import { login } from '../actions';

export const metadata = { title: 'Staff sign-in', robots: { index: false } };

export default async function Login() {
  const t = await getTenant();
  if (await currentStaff()) redirect('/admin');
  return (
    <main data-theme="desk" className="min-h-dvh bg-page font-body text-ink"><div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <div className="rail -mx-2" />
      <div className="slip flex flex-col gap-6 p-7">
        <h1 className="title text-4xl">{t.name} staff</h1>
        <ActionForm action={login} button="Sign in">
          <label className="label">Email<input name="email" type="email" required autoComplete="username" className="field" /></label>
          <label className="label">Password<input name="password" type="password" required autoComplete="current-password" className="field" /></label>
        </ActionForm>
      </div>
      <div className="torn" aria-hidden />
    </div></main>
  );
}
