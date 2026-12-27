import 'server-only';
import { withTenant } from './db';
import { menuInclude } from './orders';
import { missing } from './stock';

export async function loadMenu(tenantId: string) {
  return withTenant(tenantId, async (tx) => {
    const cats = await tx.category.findMany({ orderBy: { sort: 'asc' }, include: { items: { where: { archived: false }, orderBy: { sort: 'asc' }, include: menuInclude } } });
    const out = await missing(tx);
    return cats
      .filter((c) => c.items.length)
      .map((c) => ({
        id: c.id,
        name: c.name,
        items: c.items.map((i) => ({
          id: i.id, name: i.name, description: i.description, priceCents: i.priceCents, imageId: i.imageId, available: i.available && !out.has(i.id),
          groups: i.groups.map((g) => ({ id: g.id, name: g.name, min: g.min, max: g.max, options: g.options.map((o) => ({ id: o.id, name: o.name, priceCents: o.priceCents, available: o.available })) })),
        })),
      }));
  });
}
export type Menu = Awaited<ReturnType<typeof loadMenu>>;
export type MenuMeal = Menu[number]['items'][number];
