'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireStaff, staysIn } from '@/lib/auth';
import { sha256, token } from '@/lib/crypto';
import { allow, audit, db, withTenant } from '@/lib/db';
import { form, text, type Result } from '@/lib/form';
import { menuInclude } from '@/lib/orders';
import { addressOf, groupKitchens, kitchenBase, makeSlug, slugProblem, taken } from '@/lib/platform';
import { UserError } from '@/lib/pricing';

const session = async () => sha256((await cookies()).get('staff')?.value ?? '');

export async function addKitchen(_: Result, f: FormData): Promise<Result> {
  const { tenant } = await requireStaff('OWNER');
  return form(async () => {
    if (!(await allow(`add-kitchen:${tenant.id}`, 10, 86_400))) throw new UserError('That is a lot of kitchens for one day. Ask the Takeaway Pro team to add the rest.');
    const name = z.string().min(2, 'Name the kitchen.').max(60).parse(text(f, 'name'));
    const slug = makeSlug(text(f, 'slug') || name);
    const bad = slugProblem(slug); if (bad) throw new UserError(bad);
    try { await db.$queryRaw`SELECT group_add(${await session()}, ${slug}, ${`${slug}.${kitchenBase()}`}, ${name}, ${text(f, 'address').slice(0, 160)})`; } catch (e) { if (taken(e)) throw new UserError(`${slug}.${kitchenBase()} is taken. Choose another web address.`); throw e; }
    return `${name} is added. The Takeaway Pro team will check it and switch it on. You can set it up now.`;
  });
}

export async function enterKitchen(id: string) {
  const { tenant } = await requireStaff('OWNER');
  const pass = token(32);
  const [r] = await db.$queryRaw<{ host: string }[]>`SELECT group_enter(${await session()}, ${id}, ${sha256(pass)}) AS host`;
  redirect(`${await addressOf(r!.host)}/admin/enter?pass=${pass}${(await staysIn(tenant.id)) ? '&stay=1' : ''}`);
}

/** Copies the menu, choices and photos of this kitchen into an empty one with the same owner. */
export async function copyMenu(id: string): Promise<Result> {
  const { tenant, staff } = await requireStaff('OWNER');
  return form(async () => {
    const mine = await groupKitchens(await session(), new Date());
    const to = mine.find((k) => k.id === id && k.id !== tenant.id);
    if (!to) throw new UserError('That is not one of your kitchens.');
    const from = await withTenant(tenant.id, async (tx) => ({ cats: await tx.category.findMany({ orderBy: { sort: 'asc' } }), items: await tx.menuItem.findMany({ where: { archived: false }, include: menuInclude }) }));
    const photos = await withTenant(tenant.id, (tx) => tx.asset.findMany({ where: { id: { in: from.items.flatMap((i) => i.imageId ?? []) } } }));
    await withTenant(to.id, async (tx) => {
      if (await tx.menuItem.count({ where: { archived: false } })) throw new UserError(`${to.name} already has a menu, so nothing was copied.`);
      const cat = new Map<string, string>(), photo = new Map<string, string>();
      for (const c of from.cats) cat.set(c.id, (await tx.category.upsert({ where: { tenantId_name: { tenantId: to.id, name: c.name } }, create: { tenantId: to.id, name: c.name, sort: c.sort }, update: {} })).id);
      for (const { id: old, createdAt: _at, ...p } of photos) photo.set(old, (await tx.asset.create({ data: { ...p, tenantId: to.id } })).id);
      for (const i of from.items) await tx.menuItem.create({ data: {
        tenantId: to.id, categoryId: cat.get(i.categoryId)!, name: i.name, description: i.description, priceCents: i.priceCents, sort: i.sort, imageId: i.imageId ? photo.get(i.imageId) ?? null : null,
        groups: { create: i.groups.map((g) => ({ tenantId: to.id, name: g.name, min: g.min, max: g.max, sort: g.sort, options: { create: g.options.map((o) => ({ tenantId: to.id, name: o.name, priceCents: o.priceCents, sort: o.sort })) } })) },
      } });
      await audit(tx, to.id, staff.name, 'Copied a menu', `${from.items.length} meals from ${tenant.name}`);
    });
    return `${from.items.length} meals copied to ${to.name}`;
  });
}
