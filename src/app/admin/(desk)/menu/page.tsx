import Link from 'next/link';
import { Toggle } from '@/components/admin';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { rand } from '@/lib/format';
import { missing } from '@/lib/stock';
import { setAvailable } from '../../actions';

export const metadata = { title: 'Menu' };

export default async function MenuPage() {
  const { tenant, staff } = await requireStaff('OWNER', 'MANAGER', 'KITCHEN');
  const boss = staff.role !== 'KITCHEN';
  const out = await withTenant(tenant.id, missing);
  const cats = await withTenant(tenant.id, (tx) => tx.category.findMany({ orderBy: { sort: 'asc' }, include: { items: { where: { archived: false }, orderBy: { sort: 'asc' } } } }));
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="title text-4xl">Menu</h1>{boss && <Link href="/admin/menu/new" className="btn btn-main">Add a meal</Link>}</div>
      {!cats.some((c) => c.items.length) && <p className="text-lg">No meals yet. Add your first one to open the shop.</p>}
      {cats.filter((c) => c.items.length).map((c) => (
        <section key={c.id}>
          <h2 className="pb-3 text-2xl font-extrabold">{c.name}</h2>
          <ul className="card card-list">
            {c.items.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line px-4 py-3">
                {i.imageId ? <img src={`/media/${i.imageId}`} alt="" loading="lazy" className="size-16 rounded-[16px] object-cover" /> : <div className="size-16 rounded-[16px] bg-soft" />}
                <div className="min-w-0 flex-[1_1_220px]"><p className="text-lg font-extrabold">{i.name}</p><p className="truncate text-muted">{i.description}</p>{out.has(i.id) && <p className="font-bold text-alert">Sold out: no {out.get(i.id)!.toLowerCase()} left</p>}</div>
                <span className="tab-nums text-lg font-extrabold">{rand(i.priceCents)}</span>
                <Toggle on={i.available} label={`${i.name} in stock`} yes="In stock" no="Sold out" action={setAvailable.bind(null, i.id)} />
                {boss && <Link href={`/admin/menu/${i.id}`} aria-label={`Edit ${i.name}`} className="inline-flex min-h-11 items-center px-2 font-bold underline">Edit</Link>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
