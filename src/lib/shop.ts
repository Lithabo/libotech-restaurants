import { isStopped } from './billing';
import type { Tx } from './db';
import { clock } from './format';
import { openUntil } from './hours';
import type { Tenant } from './tenant';

/** Is the kitchen open, and what do we tell people? Used by the header and the front page. */
export async function openState(tx: Tx, t: Tenant) {
  const hours = await tx.openingHours.findMany();
  const until = openUntil(new Date(), hours, await tx.specialHours.findMany());
  const stopped = isStopped(t);
  const end = until && (clock(until) === '00:00' ? 'midnight' : clock(until));
  return {
    hours,
    open: t.state === 'ACTIVE' && !stopped && !t.paused && !!until,
    short: t.state === 'SUSPENDED' ? 'Online orders are off' : t.state !== 'ACTIVE' ? 'Online orders soon' : stopped ? 'Taking a short break' : t.paused ? 'Orders are paused' : until ? `Open until ${end}` : 'Closed now',
    text: t.state === 'SUSPENDED' ? 'This kitchen is not taking online orders right now.' : t.state !== 'ACTIVE' ? 'This kitchen is not taking online orders yet.' : stopped ? 'This kitchen is taking a short break.' : t.paused ? 'The kitchen has paused orders for now.' : until ? `Open now, until ${end}.` : 'Closed now. You can order for later.',
  };
}

/** Until LiboTech switches a kitchen on, customers order on WhatsApp, if it has a number. */
export const onWhatsapp = (t: Tenant) => t.state === 'PENDING' && !!t.whatsapp;

export const hasCatering = (t: Tenant) => t.cateringEnabled && t.state !== 'SUSPENDED' && !isStopped(t);
