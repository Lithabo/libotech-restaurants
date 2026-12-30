import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';

const key = () => {
  const hex = process.env.SECRETS_KEY ?? '';
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error('SECRETS_KEY must be 64 hex characters. Run: openssl rand -hex 32');
  return Buffer.from(hex, 'hex');
};

export function encrypt(text: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}

export function decrypt(blob: string): string {
  const b = Buffer.from(blob, 'base64');
  const d = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const hmac512 = (secret: string, body: string) => createHmac('sha512', secret).update(body).digest('hex');
/** Signs text with the site's own key, so a link can prove we made it. */
export const sign = (text: string) => createHmac('sha256', key()).update(text).digest('base64url');
export const token = (bytes = 24) => randomBytes(bytes).toString('base64url');
export const sixDigits = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

export function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const derive = (pw: string, salt: string) =>
  new Promise<Buffer>((ok, no) => scrypt(pw, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await derive(pw, salt)).toString('hex')}`;
}

export async function checkPassword(pw: string, stored: string): Promise<boolean> {
  const [salt = '', hash = ''] = stored.split(':');
  return sameText((await derive(pw, salt)).toString('hex'), hash);
}
