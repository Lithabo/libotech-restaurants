import 'server-only';
import { db, withTenant } from './db';
import { readReset } from './reset';

export const findReset = (tenantId: string, code: string) => readReset(tenantId, code, (id) => withTenant(tenantId, (tx) => tx.staffUser.findFirst({ where: { id, active: true } })));
export const findAdminReset = (code: string) => readReset('platform', code, (id) => db.platformAdmin.findUnique({ where: { id } }));
