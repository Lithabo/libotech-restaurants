'use client';
import { useRouter } from 'next/navigation';
import { useActionState } from 'react';
import { useCart, type Line } from '@/components/cart';
import { askForCode, saveDetails, useCode as submitCode, type CodeState } from '../actions';

export function SignIn() {
  const [s, act, busy] = useActionState(async (prev: CodeState, form: FormData) => (form.get('again') ? askForCode(prev, form) : prev.step === 'email' ? askForCode(prev, form) : submitCode(prev, form)), { step: 'email', email: '' });
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-md flex-col justify-center gap-5 px-4 py-10">
      <h1 className="title text-5xl">Sign in</h1>
      <p className="text-lg">{s.step === 'email' ? 'See past orders and use your points. We email you a code, so there is no password to remember.' : `We sent a six-digit code to ${s.email}.`}</p>
      <form action={act} className="flex flex-col gap-4 rounded-[28px] border border-line bg-surface p-6 text-ink" key={s.step}>
        {s.step === 'email' ? <label className="label">Email<input name="email" type="email" required autoComplete="email" defaultValue={s.email} className="field" /></label> : <label className="label">Code<input name="code" required inputMode="numeric" autoComplete="one-time-code" maxLength={7} className="field text-2xl tracking-widest" /></label>}
        {s.demoCode && <p className="rounded-[14px] bg-accent p-3 font-bold text-onaccent">Demo mode, so no email is sent. Your code is {s.demoCode}</p>}
        {s.error && <p role="alert" className="font-bold text-alert">{s.error}</p>}
        <button disabled={busy} className="btn btn-main">{s.step === 'email' ? 'Send my code' : 'Sign in'}</button>
      </form>
      {s.step === 'code' && <form action={act}><input type="hidden" name="again" value="1" /><input type="hidden" name="email" value={s.email} /><button disabled={busy} className="min-h-11 font-bold underline">Send a new code</button></form>}
    </div>
  );
}

export function OrderAgain({ lines }: { lines: Omit<Line, 'key'>[] }) {
  const { replace } = useCart();
  const router = useRouter();
  return <button type="button" className="btn btn-main" onClick={() => { replace(lines); router.push('/checkout'); }}>Order again</button>;
}

export function Details({ name, phone, email, marketing }: { name: string; phone: string; email: string; marketing: boolean }) {
  const [s, act, busy] = useActionState(saveDetails, {} as { ok?: string; error?: string });
  return (
    <form action={act} className="flex flex-col gap-4 rounded-[28px] border border-line bg-surface p-6 text-ink">
      <h2 className="text-xl font-bold">Your details</h2>
      <p className="break-words">{email}</p>
      <label className="label">Name<input name="name" required defaultValue={name} autoComplete="name" className="field" /></label>
      <label className="label">Cell number<input name="phone" required type="tel" defaultValue={phone} autoComplete="tel" className="field" /></label>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="marketing" defaultChecked={marketing} className="size-5" />Tell me about specials</label>
      <p role="status" className={s.error ? 'font-bold text-alert' : 'font-bold'}>{s.error ?? s.ok}</p>
      <button disabled={busy} className="btn btn-main">Save details</button>
    </form>
  );
}
