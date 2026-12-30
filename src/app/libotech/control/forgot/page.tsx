import type { Metadata } from 'next';
import { Top } from '../../top';
import { adminForgot } from '../../actions';
import { ForgotForm } from '@/components/sign-in';

export const metadata: Metadata = { title: { absolute: 'Forgot password' }, robots: { index: false } };
export default function Forgot() {
  return <><Top /><main className="mx-auto flex max-w-md flex-col gap-5 px-5 pt-36 pb-16"><h1 className="title text-4xl">Forgot password</h1><p>Type the email you sign in with. We send you a link to choose a new password.</p><ForgotForm action={adminForgot} back="/control/login" /></main></>;
}
