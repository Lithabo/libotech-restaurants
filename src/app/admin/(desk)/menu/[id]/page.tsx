import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MealForm } from '@/components/admin';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { menuInclude } from '@/lib/orders';
import { removeMeal } from '../../../actions';

export const metadata = { title: 'Edit meal' };
const plain = (c: number) => (c % 100 ? (c / 100).toFixed(2) : String(c / 100));

export default async function MealPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ added?: string }> }) {
  const { tenant } = await requireStaff('OWNER', 'MANAGER');
  const { id } = await params;
  const isNew = id === 'new';
  const d = await withTenant(tenant.id, async (tx) => ({
    item: isNew ? null : await tx.menuItem.findFirst({ where: { id, archived: false }, include: { ...menuInclude, category: true } }),
    cats: await tx.category.findMany({ orderBy: { sort: 'asc' } }),
  }));
  if (!isNew && !d.item) notFound();
  const i = d.item;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="title text-4xl">{i ? i.name : 'Add a meal'}</h1><Link href="/admin/menu" className="inline-flex min-h-11 items-center font-bold underline">Back to the menu</Link></div>
      {(await searchParams).added && <p role="status" className="rounded-[18px] bg-[#cfe8d6] p-4 font-bold">The meal is on your menu.</p>}
      <MealForm
        id={i?.id ?? null}
        categories={d.cats.map((c) => c.name)}
        meal={i ? { name: i.name, description: i.description, price: plain(i.priceCents), category: i.category.name, available: i.available, imageId: i.imageId, groups: i.groups.map((g) => ({ id: g.id, name: g.name, min: g.min, max: g.max, options: g.options.map((o) => ({ id: o.id, name: o.name, price: plain(o.priceCents), available: o.available })) })) } : { name: '', description: '', price: '', category: d.cats[0]?.name ?? '', available: true, imageId: null, groups: [] }}
      />
      {i && <details className="card p-6"><summary className="font-bold">Remove this meal</summary><p className="py-3">It leaves the menu straight away. Past orders and receipts keep it.</p><form action={removeMeal.bind(null, i.id)}><button className="btn bg-alert text-white">Remove {i.name}</button></form></details>}
    </div>
  );
}
