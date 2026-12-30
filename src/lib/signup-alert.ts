import 'server-only';
import { platformHost } from './platform-host';
import { planName } from './plans';

type SignUp = { name: string; kind: string; plan: string; address: string; owner: string; phone: string; email: string };

/**
 * Emails the Takeaway Pro team when a kitchen signs up. It has its own key, so it can be on
 * while emails to the kitchens' customers are still off. A failure never affects the sign-up.
 */
export async function alertTeam(k: SignUp) {
  const { SIGNUP_ALERT_KEY: key, SIGNUP_ALERT_TO: to, SIGNUP_ALERT_FROM: from } = process.env;
  if (!key || !to || !from) return false;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: `Takeaway Pro <${from}>`, to, subject: `New kitchen: ${k.name.replace(/\s+/g, ' ')}`,
      text: [`${k.name} signed up on Takeaway Pro and is waiting for you to switch it on.`, '', `Owner: ${k.owner}`, `Phone: ${k.phone}`, `Email: ${k.email}`, `Kind: ${k.kind}`, `Plan: ${planName(k.plan)}`, `Area: ${k.address}`, '', `Check it and switch it on: https://${platformHost()}/control`].join('\n'),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Sign-up alert ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return true;
}
