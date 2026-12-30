import 'server-only';
import { platformHost } from './platform-host';
import { planName } from './plans';
import { teamMail } from './team-mail';

type SignUp = { name: string; kind: string; plan: string; address: string; owner: string; phone: string; email: string };

/**
 * Emails the Takeaway Pro team when a kitchen signs up. It has its own key, so it can be on
 * while emails to the kitchens' customers are still off. A failure never affects the sign-up.
 */
export async function alertTeam(k: SignUp) {
  return teamMail({
    subject: `New kitchen: ${k.name.replace(/\s+/g, ' ')}`,
    text: [`${k.name} signed up on Takeaway Pro and is waiting for you to switch it on.`, '', `Owner: ${k.owner}`, `Phone: ${k.phone}`, `Email: ${k.email}`, `Kind: ${k.kind}`, `Plan: ${planName(k.plan)}`, `Area: ${k.address}`, '', `Check it and switch it on: https://${platformHost()}/control`].join('\n'),
  });
}
