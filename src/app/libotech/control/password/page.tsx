import type { Metadata } from 'next';
import Link from 'next/link';
import { Top } from '../../top';
import { changeAdminPassword } from '../../actions';
import { ActionForm } from '@/components/admin';
import { requireAdmin } from '@/lib/platform';

export const metadata: Metadata = { title: { absolute: 'Change your password' }, robots: { index: false } };
export default async function Password() {
  await requireAdmin();
  return <><Top /><main className="mx-auto max-w-md px-5 pt-36 pb-16"><h1 className="title pb-6 text-4xl">Change your password</h1><ActionForm action={changeAdminPassword} button="Save password" reset><label className="label">Password now<input name="now" type="password" required autoComplete="current-password" className="field" /></label><label className="label">New password<input name="next" type="password" required minLength={12} autoComplete="new-password" className="field" /><span className="font-normal text-muted">At least 12 characters. Three random words work well.</span></label></ActionForm><p className="pt-6"><Link href="/control" className="inline-flex min-h-11 items-center font-bold underline">Back to your kitchens</Link></p></main></>;
}
