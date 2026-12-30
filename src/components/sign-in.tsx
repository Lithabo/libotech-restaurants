import Link from 'next/link';
import { ActionForm } from './admin';
import { PasswordField } from './password';
import type { Result } from '@/lib/form';

type Action = (p: Result, f: FormData) => Promise<Result>;
export const NEW_PASSWORD = 'At least 12 characters. Three random words work well.';
const link = 'inline-flex min-h-11 items-center self-start font-bold underline underline-offset-4';

/** The same three forms on every sign-in page, for kitchens and for the Takeaway Pro team. */
export function SignInForm({ action, forgot }: { action: Action; forgot: string }) {
  return (
    <ActionForm action={action} button="Sign in">
      <label className="label">Email<input name="email" type="email" required autoComplete="username" className="field" /></label>
      <PasswordField autoComplete="current-password" />
      <div className="flex flex-col">
        <label className="flex min-h-11 items-center gap-3 font-bold"><input type="checkbox" name="stay" aria-describedby="stay-hint" className="size-5" />Stay signed in for 30 days</label>
        <p id="stay-hint" className="pl-8 text-muted">Only on your own phone or computer, not on a shared till.</p>
      </div>
      <Link href={forgot} className={link}>Forgot password?</Link>
    </ActionForm>
  );
}

export function ForgotForm({ action, back }: { action: Action; back: string }) {
  return (
    <>
      <ActionForm action={action} button="Email me a link">
        <label className="label">Email<input name="email" type="email" required autoComplete="username" className="field" /></label>
      </ActionForm>
      <Link href={back} className={link}>Back to sign-in</Link>
    </>
  );
}

export function ResetForm({ action, code, forgot }: { action: Action; code: string | null; forgot: string }) {
  if (!code) return <><p>This link has been used already or is older than an hour.</p><Link href={forgot} className={link}>Send me a new link</Link></>;
  return (
    <ActionForm action={action} button="Save and sign in">
      <input type="hidden" name="code" value={code} />
      <PasswordField label="New password" name="next" minLength={12} maxLength={200} autoComplete="new-password" hint={NEW_PASSWORD} />
    </ActionForm>
  );
}
