'use server';
import { z } from 'zod';
import { hashPassword } from '@/lib/crypto';
import { audit, db, withTenant } from '@/lib/db';
import { form, text, type Result } from '@/lib/form';
import { kitchenFields } from '@/lib/kitchen-fields';
import { addressOf, allKitchens, kitchenBase, makeSlug, requireAdmin, slugProblem, taken } from '@/lib/platform';
import { UserError } from '@/lib/pricing';
import { isLook, type Look } from '@/lib/samples';
import { easyPassword, fillStarter } from '@/lib/starter';

export type Login = { id: string; kitchen: string; owner: string; phone: string; site: string; email: string; password: string };
export type WithLogin = Result & { login?: Login };

/** Every job here first checks that LiboTech is asking, and that the kitchen is real. */
async function reach(id: string) {
  const { session, name } = await requireAdmin();
  const k = (await allKitchens(session)).find((x) => x.id === id);
  if (!k) throw new UserError('That kitchen is not on the list any more.');
  return { k, by: `${name}, LiboTech` };
}

export async function createKitchen(_: Result, f: FormData): Promise<WithLogin> {
  const { session, name: admin } = await requireAdmin();
  let login: Login | undefined;
  const r = await form(async () => {
    const p = z.object(kitchenFields).parse(Object.fromEntries(Object.keys(kitchenFields).map((k) => [k, text(f, k)])));
    const slug = makeSlug(text(f, 'slug') || p.name), host = `${slug}.${kitchenBase()}`, look: Look = isLook(text(f, 'theme')) ? (text(f, 'theme') as Look) : 'docket';
    const bad = slugProblem(slug); if (bad) throw new UserError(bad);
    const password = easyPassword();
    let id = '';
    try {
      const [row] = await db.$queryRaw<{ id: string }[]>`SELECT kitchen_apply(${slug}, ${host}, ${p.name}, ${p.kind}, ${p.plan}, ${look}, ${p.address}, ${p.phone}, ${p.email}, ${p.owner}, ${await hashPassword(password)}) AS id`;
      id = row!.id;
    } catch (e) { if (taken(e)) throw new UserError(`${host} is taken. Choose another web address.`); throw e; }
    login = { id, kitchen: p.name, owner: p.owner, phone: p.phone, site: await addressOf(host), email: p.email, password };
    // The kitchen exists from here on, so a problem below is reported beside the sign-in details instead of hiding them.
    const missed: string[] = [];
    if (f.get('sample') === 'on') await withTenant(id, async (tx) => { const n = await fillStarter(tx, id, p.kind, look); await audit(tx, id, `${admin}, LiboTech`, 'Added a sample menu', `${n} meals`); }).catch((e) => { console.error(e); missed.push('The sample menu was not added. Try again from its page.'); });
    if (f.get('live') === 'on') await db.$executeRaw`SELECT platform_set_kitchen(${session}, ${id}, 'ACTIVE', NULL)`.catch((e: unknown) => { console.error(e); missed.push('It is not switched on yet. Do that from its page.'); });
    return [`${p.name} is added.`, ...missed].join(' ');
  });
  return { ...r, login };
}

export async function saveKitchen(id: string, _: Result, f: FormData): Promise<Result> {
  await requireAdmin();
  return form(async () => {
    const { k, by } = await reach(id);
    const { name, address, phone, email, kind } = kitchenFields;
    const p = z.object({ name, address, phone, email, kind }).parse(Object.fromEntries(['name', 'address', 'phone', 'email', 'kind'].map((x) => [x, text(f, x)])));
    const theme = text(f, 'theme'); if (!isLook(theme)) throw new UserError('Choose a look from the list.');
    await withTenant(k.id, async (tx) => { await tx.tenant.update({ where: { id: k.id }, data: { ...p, theme } }); await audit(tx, k.id, by, 'Changed kitchen details'); });
    return 'Details saved';
  });
}

export async function addSample(id: string): Promise<Result> {
  await requireAdmin();
  return form(async () => {
    const { k, by } = await reach(id);
    return withTenant(k.id, async (tx) => {
      const { theme } = await tx.tenant.findUniqueOrThrow({ where: { id: k.id }, select: { theme: true } });
      const n = await fillStarter(tx, k.id, k.kind, isLook(theme) ? theme : 'docket');
      await audit(tx, k.id, by, 'Added a sample menu', `${n} meals`);
      return `${n} sample meals added`;
    });
  });
}

/** Gives the owner a fresh password and signs out every device that used the old one. */
export async function newLogin(id: string): Promise<WithLogin> {
  await requireAdmin();
  let login: Login | undefined;
  const r = await form(async () => {
    const { k, by } = await reach(id);
    const password = easyPassword(), passwordHash = await hashPassword(password);
    const who = await withTenant(k.id, async (tx) => {
      const s = await tx.staffUser.findFirst({ where: { role: 'OWNER', email: { not: null } }, orderBy: [{ active: 'desc' }, { name: 'asc' }] });
      if (!s) throw new UserError('This kitchen has no owner who signs in with an email.');
      await tx.staffUser.update({ where: { id: s.id }, data: { passwordHash, active: true } });
      await tx.staffSession.deleteMany({ where: { staffId: s.id } });
      await tx.rateLimit.deleteMany({ where: { key: `login:${k.id}:${s.email}` } });
      await audit(tx, k.id, by, 'Gave the owner a new password', s.name);
      return s;
    });
    login = { id: k.id, kitchen: k.name, owner: who.name, phone: k.phone, site: await addressOf(k.host), email: who.email!, password };
    return 'New password made. The old one has stopped working.';
  });
  return { ...r, login };
}
