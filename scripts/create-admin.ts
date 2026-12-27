// Gives someone at LiboTech access to the control page. Example:
// npm run admin:create -- --email you@example.com --name "Your name"
import { parseArgs } from 'node:util';
import { hashPassword, token } from '@/lib/crypto';
import { owner } from './owner';

const { values: v } = parseArgs({ options: { email: { type: 'string' }, name: { type: 'string' } } });
if (!v.email || !v.name) throw new Error('Give --email and --name');
const password = token(12);
const email = v.email.toLowerCase();
const passwordHash = await hashPassword(password);
const a = await owner.platformAdmin.upsert({ where: { email }, create: { email, name: v.name, passwordHash }, update: { name: v.name, passwordHash } });
await owner.platformSession.deleteMany({ where: { adminId: a.id } });
console.log(`${v.name} can sign in at /control on your platform address.\nEmail: ${email}\nPassword: ${password}`);
await owner.$disconnect();
