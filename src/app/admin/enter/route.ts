import { redirect } from 'next/navigation';
import { signInStaff } from '@/lib/auth';
import { sha256 } from '@/lib/crypto';
import { audit, withTenant } from '@/lib/db';
import { getTenant } from '@/lib/tenant';

/** An owner arriving from another of their kitchens. The pass works once, for a minute. */
export async function GET(req: Request) {
  const t = await getTenant();
  const id = sha256(new URL(req.url).searchParams.get('pass') ?? '');
  const staff = await withTenant(t.id, async (tx) => {
    const pass = await tx.handoff.findUnique({ where: { id } });
    await tx.handoff.deleteMany({ where: { OR: [{ id }, { expiresAt: { lt: new Date() } }] } });
    const who = pass && pass.expiresAt > new Date() ? await tx.staffUser.findFirst({ where: { id: pass.staffId, active: true } }) : null;
    if (who) await audit(tx, t.id, who.name, 'Came in from another kitchen');
    return who;
  });
  if (staff) await signInStaff(t.id, staff.id, new URL(req.url).searchParams.get('stay') === '1');
  redirect(staff ? '/admin' : '/admin/login');
}
