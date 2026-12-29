import { changeAdminPassword } from '../../../actions';
import { ActionForm } from '@/components/admin';
import { requireAdmin } from '@/lib/platform';

export default async function Password() {
  await requireAdmin();
  return <div className="mx-auto max-w-xl"><h1 className="title pb-6 text-4xl">Change your password</h1><div className="card p-6"><ActionForm action={changeAdminPassword} button="Save password" reset><label className="label">Password now<input name="now" type="password" required autoComplete="current-password" className="field" /></label><label className="label">New password<input name="next" type="password" required minLength={12} autoComplete="new-password" className="field" /><span className="font-normal text-muted">At least 12 characters. Three random words work well.</span></label></ActionForm></div></div>;
}
