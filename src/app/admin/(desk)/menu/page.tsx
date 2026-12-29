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
  const all = cats.flatMap((c) => c.items), count = all.length, off = all.filter((i) => !i.available || out.has(i.id)).length;
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="title text-4xl">Menu</h1><p className="pt-1.5 text-lg text-muted">{count} {count === 1 ? 'meal' : 'meals'}, {off ? `${off} sold out` : 'all in stock'}</p></div>{boss && <Link href="/admin/menu/new" className="btn btn-main">Add a meal</Link>}</div>
      {!cats.some((c) => c.items.length) && <p className="text-lg">No meals yet. Add your first one to open the shop.</p>}
      {cats.filter((c) => c.items.length).map((c) => (
        <section key={c.id}>
          <h2 className="pb-3 text-2xl font-extrabold">{c.name}</h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,232px),1fr))] gap-4">
            {c.items.map((i) => {
              const none = out.has(i.id) ? `No ${out.get(i.id)!.toLowerCase()} left` : '';
              return (
                <li key={i.id} className="relative flex flex-col overflow-hidden rounded-[22px] bg-surface">
                  <div className="relative">{i.imageId ? <img src={`/media/${i.imageId}?w=480`} alt="" loading="lazy" className={`aspect-[4/3] w-full bg-photo object-cover ${none || !i.available ? 'opacity-55 grayscale' : ''}`} /> : <div className="grid aspect-[4/3] w-full place-items-center bg-photo text-muted">No photo yet</div>}
                    {none && <p className="absolute top-3 left-3 rounded-full bg-alert px-3 py-1 font-bold text-white">{none}</p>}</div>
                  <div className="flex flex-1 flex-col gap-1 p-4">
                    <div className="flex items-start justify-between gap-3"><h3 className="text-lg leading-tight font-extrabold">{i.name}</h3><span className="tab-nums text-lg leading-tight font-extrabold">{rand(i.priceCents)}</span></div>
                    <p className="line-clamp-2 text-muted">{i.description}</p>
                    <div className="mt-auto flex items-center justify-between gap-2 pt-3"><Toggle on={i.available} label={`${i.name} in stock`} yes="In stock" no="Sold out" action={setAvailable.bind(null, i.id)} />{boss && <Link href={`/admin/menu/${i.id}`} aria-label={`Edit ${i.name}`} className="inline-flex min-h-11 items-center px-2 font-bold underline">Edit</Link>}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
