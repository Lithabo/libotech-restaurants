import 'server-only';
import { sameText, sign } from './crypto';

type Who = { id: string; email: string | null; passwordHash: string | null };
const HOUR = 3_600_000;
// The password now is part of the signature, so a link stops working once it has been used.
const seal = (place: string, w: Who, until: string) => sign(['reset', place, w.id, until, w.email ?? '', w.passwordHash ?? ''].join('|'));

/** A code for a reset link. "place" is the kitchen's id or "platform", so a code only works where it was asked for. */
export function resetCode(place: string, w: Who, now = Date.now()) {
  const until = String(now + HOUR);
  return `${w.id}.${until}.${seal(place, w, until)}`;
}

/** Finds the person a code belongs to, or null if it is old, used or changed. */
export async function readReset<T extends Who>(place: string, code: string, find: (id: string) => Promise<T | null>, now = Date.now()): Promise<T | null> {
  const [id, until, seen, more] = code.split('.');
  if (!id || !until || !seen || more !== undefined || !/^\d{13}$/.test(until) || +until < now) return null;
  const who = await find(id);
  return who && sameText(seen, seal(place, who, until)) ? who : null;
}

const mail = () => ({ key: process.env.RESEND_API_KEY || process.env.SIGNUP_ALERT_KEY, from: process.env.EMAIL_FROM || process.env.SIGNUP_ALERT_FROM });
export const canEmailReset = () => { const { key, from } = mail(); return !!key && !!from; };

export async function emailReset(to: string, name: string, place: string, url: string) {
  const { key, from } = mail();
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: `Takeaway Pro <${from}>`, to, subject: 'Choose a new password',
      text: [`Hi ${name},`, '', `Someone asked for a new password for your sign-in at ${place}. Choose one here:`, url, '', 'The link works once, for one hour. If you did not ask for it, ignore this email and your password stays the same.'].join('\n'),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Password email ${res.status}: ${(await res.text()).slice(0, 200)}`);
}
