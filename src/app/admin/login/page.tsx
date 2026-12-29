import { redirect } from 'next/navigation';
import { ActionForm } from '@/components/admin';
import { currentStaff } from '@/lib/auth';
import { isPractice, keepPractising } from '@/lib/practice';
import { getTenant } from '@/lib/tenant';
import { login } from '../actions';

export const metadata = { title: 'Staff sign-in', robots: { index: false } };
export const maxDuration = 60;

export default async function Login() {
  const t = await getTenant();
  if (await currentStaff()) redirect('/admin');
  if (isPractice(t)) await keepPractising(t);
  return (
    <main data-theme="desk" data-brand={t.theme} className="grid min-h-dvh bg-[var(--side)] font-body text-ink lg:grid-cols-[minmax(0,1.25fr)_minmax(440px,1fr)]">
      <div className="relative flex min-h-52 flex-col justify-end overflow-hidden text-white">
        {t.heroImageId && <img src={`/media/${t.heroImageId}`} alt="" className="absolute inset-0 size-full object-cover" />}
        <div className="relative flex items-center gap-4 bg-gradient-to-t from-black/80 to-transparent px-6 pt-24 pb-10 sm:px-10 lg:pb-12">
          {t.logoImageId ? <img src={`/media/${t.logoImageId}`} alt="" className="desk-mark size-16" /> : <span aria-hidden className="desk-mark title">{t.name[0]}</span>}
          <p className="title text-3xl lg:text-5xl">{t.name}</p>
        </div>
      </div>
      <div className="-mt-6 flex flex-col justify-center rounded-t-[28px] bg-page px-6 py-10 sm:px-12 lg:m-2.5 lg:rounded-[26px]"><div className="mx-auto flex w-full max-w-sm flex-col gap-7">
        <div><h1 className="title text-4xl">Staff sign-in</h1><p className="pt-2 text-lg text-muted">Orders, till, menu and sales in one place.</p></div>
        <ActionForm action={login} button="Sign in">
          <label className="label">Email<input name="email" type="email" required autoComplete="username" className="field" /></label>
          <label className="label">Password<input name="password" type="password" required autoComplete="current-password" className="field" /></label>
        </ActionForm>
      </div></div>
    </main>
  );
}
