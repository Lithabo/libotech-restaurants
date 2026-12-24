import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@/generated/prisma/client';

const make = () => new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const store = globalThis as unknown as { prisma?: PrismaClient };
/** Only shop details and domains can be read here. Everything else needs withTenant. */
export const db = (store.prisma ??= make());

export type Tx = Prisma.TransactionClient;

/** Runs fn in a transaction that PostgreSQL limits to one restaurant's rows. */
export function withTenant<T>(tenantId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
      return fn(tx);
    },
    { timeout: 15_000, maxWait: 10_000 },
  );
}

export async function audit(tx: Tx, tenantId: string, actor: string, action: string, detail = '') {
  await tx.auditLog.create({ data: { tenantId, actor, action, detail } });
}

/** True while the caller is within the limit. */
export async function allow(key: string, limit: number, seconds: number): Promise<boolean> {
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt") VALUES (${key}, 1, now() + make_interval(secs => ${seconds}))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" < now() THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" < now() THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
    RETURNING "count"`;
  return (rows[0]?.count ?? 1) <= limit;
}

/** Forgets counted tries, for example after a correct password. */
export async function forgive(...keys: string[]) {
  await db.rateLimit.deleteMany({ where: { key: { in: keys } } });
}

/** Takes back one counted try, so correct attempts do not use up a shared mobile address. */
export async function uncount(key: string) {
  await db.rateLimit.updateMany({ where: { key, count: { gt: 0 } }, data: { count: { decrement: 1 } } });
}
