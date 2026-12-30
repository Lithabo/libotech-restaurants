'use server';
import { requireStaff } from '@/lib/auth';
import { decrypt, encrypt, sha256 } from '@/lib/crypto';
import { allow, audit, withTenant } from '@/lib/db';
import { form, text, type Result } from '@/lib/form';
import { hasWhatsapp, whatsappPlan } from '@/lib/plans';
import { UserError } from '@/lib/pricing';
import { siteUrl } from '@/lib/tenant';
import { talk, whichNumber } from '@/lib/whatsapp';

/** The same helper customers get, for the owner to try. It sends nothing on WhatsApp. */
export async function tryChat(said: string): Promise<{ say: string }> {
  const { tenant, staff } = await requireStaff('OWNER');
  if (!(await allow(`trychat:${staff.id}`, 200, 3600))) return { say: 'That is a lot of messages. Try again in an hour.' };
  const words = String(said).slice(0, 500);
  // Trying the kitchen before it is approved should show the real thing.
  return { say: (await talk({ ...tenant, state: 'ACTIVE' }, { key: `try:${staff.id}`, phone: null, site: await siteUrl() }, words)) ?? '' };
}
export async function restartChat(): Promise<void> {
  const { tenant, staff } = await requireStaff('OWNER');
  await withTenant(tenant.id, (tx) => tx.waChat.deleteMany({ where: { id: sha256(`${tenant.id}:try:${staff.id}`) } }));
}

export async function saveWhatsapp(_: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER');
  return form(async () => {
    const phoneId = text(f, 'phoneId'), access = text(f, 'token'), secret = text(f, 'secret');
    if (phoneId && !/^\d{6,20}$/.test(phoneId)) throw new UserError('The phone number ID has digits only.');
    if (secret && !/^[0-9a-f]{32}$/i.test(secret)) throw new UserError('The app secret is 32 letters and numbers. Copy it again from Meta.');
    if (!phoneId && !access && !secret) throw new UserError('Fill in at least one box.');
    if (!(await allow(`wakeys:${tenant.id}`, 20, 900))) throw new UserError('Too many tries. Wait 15 minutes.');
    const was = await withTenant(tenant.id, (tx) => tx.tenantSecret.findUnique({ where: { tenantId: tenant.id } }));
    const id = phoneId || was?.whatsappPhoneId, key = access || (was?.whatsappTokenEnc ? decrypt(was.whatsappTokenEnc) : '');
    const found = id && key ? await whichNumber(id, key) : null;
    if (found === 'refused') throw new UserError('WhatsApp does not accept that phone number ID and access token together. Nothing was saved.');
    const data = { ...(access ? { whatsappTokenEnc: encrypt(access) } : {}), ...(phoneId ? { whatsappPhoneId: phoneId } : {}), ...(secret ? { whatsappSecretEnc: encrypt(secret) } : {}) };
    await withTenant(tenant.id, async (tx) => { await tx.tenantSecret.upsert({ where: { tenantId: tenant.id }, create: { tenantId: tenant.id, ...data }, update: data }); await audit(tx, tenant.id, staff.name, 'Changed the WhatsApp connection', ''); });
    return found && typeof found === 'object' ? `Saved. These keys belong to ${found.number}${found.name ? `, ${found.name}` : ''}` : found === 'offline' ? 'Saved, but we could not reach WhatsApp to check them' : 'Saved';
  });
}

export async function switchBot(on: boolean): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER');
  return form(async () => {
    if (on && !hasWhatsapp(tenant.plan)) throw new UserError(`WhatsApp ordering comes with the ${whatsappPlan.name} plan.`);
    const s = await withTenant(tenant.id, (tx) => tx.tenantSecret.findUnique({ where: { tenantId: tenant.id } }));
    if (on && !(s?.whatsappPhoneId && s.whatsappTokenEnc && s.whatsappSecretEnc)) throw new UserError('Connect your WhatsApp number first.');
    await withTenant(tenant.id, async (tx) => { await tx.tenant.update({ where: { id: tenant.id }, data: { whatsappBot: on } }); await audit(tx, tenant.id, staff.name, on ? 'Switched on WhatsApp ordering' : 'Switched off WhatsApp ordering', ''); });
    return '';
  });
}
export async function disconnectWhatsapp(_: Result, f: FormData): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER');
  return form(async () => {
    if (f.get('sure') !== 'on') throw new UserError('Tick the box first.');
    await withTenant(tenant.id, async (tx) => {
      await tx.tenant.update({ where: { id: tenant.id }, data: { whatsappBot: false } });
      await tx.tenantSecret.update({ where: { tenantId: tenant.id }, data: { whatsappPhoneId: null, whatsappTokenEnc: null, whatsappSecretEnc: null } });
      await audit(tx, tenant.id, staff.name, 'Disconnected WhatsApp', '');
    });
    return 'WhatsApp is disconnected';
  });
}
