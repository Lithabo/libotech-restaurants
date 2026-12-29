import Form from 'next/form';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { longDate, rand } from '@/lib/format';

export const metadata = { title: 'Customers' };
const tints = ['#fbd0d8', '#fdeba6', '#cdead7', '#cfe0fb', '#f9d9bd'];

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { tenant } = await requireStaff('OWNER', 'MANAGER');
  const q = ((await searchParams).q ?? '').trim().slice(0, 60);
  const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
  const rows = await withTenant(tenant.id, (tx) => tx.$queryRaw<{ id: string; name: string; email: string; phone: string; marketingOptIn: boolean; orders: bigint; cents: bigint; last: Date; points: bigint }[]>`
    SELECT c."id", c."name", c."email", c."phone", c."marketingOptIn", count(o."id") AS orders, coalesce(sum(o."totalCents"), 0)::bigint AS cents, max(o."paidAt") AS last,
      coalesce((SELECT sum(l."points") FROM "LoyaltyEntry" l WHERE l."customerId" = c."id"), 0) AS points
    FROM "Customer" c JOIN "Order" o ON o."customerId" = c."id" AND o."paidAt" IS NOT NULL AND o."status" <> 'DECLINED'
    WHERE c."name" ILIKE ${like} OR c."email" ILIKE ${like} OR c."phone" ILIKE ${like} GROUP BY c."id" ORDER BY cents DESC LIMIT 100`);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4"><h1 className="title text-4xl">Customers</h1><Form action="/admin/customers" className="flex items-end gap-2"><label className="label">Find a customer<input name="q" type="search" defaultValue={q} className="field" /></label><button className="btn btn-main">Find</button></Form></div>
      {rows.length ? (
        <div className="card overflow-x-auto" tabIndex={0} role="region" aria-label="Customer list">
          <table className="tab-nums w-full min-w-[760px] text-left"><thead><tr className="border-b border-line text-muted">{['Name', 'Contact', 'Last order'].map((h) => <th key={h} className="p-4">{h}</th>)}{['Orders', 'Points', 'Spent'].map((h) => <th key={h} className="p-4 text-right">{h}</th>)}</tr></thead>
            <tbody>{rows.map((c) => <tr key={c.id} className="border-b border-line"><td className="p-4"><span className="flex items-center gap-3.5"><span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full text-lg font-bold" style={{ background: tints[(c.name.charCodeAt(0) || 0) % tints.length] }}>{(c.name || c.email)[0]!.toUpperCase()}</span><span><span className="block text-lg leading-tight font-bold">{c.name || 'No name'}</span><span className="text-muted">{Number(c.orders) >= 10 ? 'Regular' : Number(c.orders) > 1 ? 'Coming back' : 'New'}</span></span></span></td><td className="p-4">{c.email}<br /><span className="text-muted">{c.phone}{c.marketingOptIn ? ', wants specials' : ''}</span></td><td className="p-4">{longDate(c.last)}</td><td className="p-4 text-right">{Number(c.orders)}</td><td className="p-4 text-right">{Number(c.points)}</td><td className="p-4 text-right text-lg font-bold">{rand(Number(c.cents))}</td></tr>)}</tbody></table>
        </div>
      ) : <p className="text-lg">{q ? `No customer matches "${q}".` : 'Customers show here after their first paid order.'}</p>}
    </div>
  );
}
