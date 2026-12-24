// Adds a restaurant. Example:
// npm run tenant:create -- --slug bafo --name "Bafo Kota" --domain bafokota.co.za --theme wall --owner thandi@example.com
import { parseArgs } from 'node:util';
import { hashPassword, token } from '@/lib/crypto';
import { owner } from './owner';

const { values: v } = parseArgs({
  options: Object.fromEntries(['slug', 'name', 'domain', 'theme', 'owner', 'phone', 'address'].map((k) => [k, { type: 'string' as const }])),
}) as { values: Record<string, string | undefined> };
for (const k of ['slug', 'name', 'domain', 'owner']) if (!v[k]) throw new Error(`Missing --${k}`);
if (!/^[a-z0-9-]{2,40}$/.test(v.slug!)) throw new Error('--slug may use a-z, 0-9 and hyphens');
if (v.theme && !['docket', 'wall'].includes(v.theme)) throw new Error('--theme is docket or wall');

const password = token(9);
const t = await owner.tenant.create({
  data: { slug: v.slug!, name: v.name!, theme: v.theme ?? 'docket', heroTitle: v.name!, heroText: 'Order online for delivery or collection.', address: v.address ?? '', phone: v.phone ?? '', email: v.owner!, paused: true },
});
await owner.domain.create({ data: { host: v.domain!.toLowerCase(), tenantId: t.id } });
await owner.tenantSecret.create({ data: { tenantId: t.id } });
await owner.openingHours.createMany({ data: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ tenantId: t.id, weekday, opens: 600, closes: 1260 })) });
await owner.staffUser.create({ data: { tenantId: t.id, email: v.owner!.toLowerCase(), name: 'Owner', role: 'OWNER', passwordHash: await hashPassword(password) } });
console.log(`${v.name} is ready at https://${v.domain}/admin\nEmail: ${v.owner}\nFirst password: ${password}\nOrders are paused until the owner resumes them.`);
await owner.$disconnect();
