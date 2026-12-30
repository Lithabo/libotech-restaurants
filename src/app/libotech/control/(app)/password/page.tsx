import { changeAdminPassword } from '../../../actions';
import { ActionForm } from '@/components/admin';
import { PasswordField } from '@/components/password';
import { NEW_PASSWORD } from '@/components/sign-in';
import { requireAdmin } from '@/lib/platform';

export default async function Password() {
  await requireAdmin();
  return <div className="mx-auto max-w-xl"><h1 className="title pb-6 text-4xl">Change your password</h1><div className="card p-6"><ActionForm action={changeAdminPassword} button="Save password" reset><PasswordField label="Password now" name="now" autoComplete="current-password" /><PasswordField label="New password" name="next" minLength={12} autoComplete="new-password" hint={NEW_PASSWORD} /></ActionForm></div></div>;
}
