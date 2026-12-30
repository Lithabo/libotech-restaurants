import { instant, local } from './hours';

// When a kitchen has to be paid for, and when it pauses. Migration 0013 uses the same pause moment.

export const GRACE_DAYS = 3;
const REMIND_DAYS = 3;
export type Stage = 'none' | 'ok' | 'soon' | 'today' | 'late' | 'stopped';
type Kitchen = { slug: string; state: string; trialEndsAt: Date | null; paidUntil: Date | null };

/** Paid or free up to "due", then three full extra days, then paused from 04:00, so it never stops in the middle of a busy evening. */
export function standing(t: Kitchen, now = new Date()): { stage: Stage; due: Date | null; stop: Date | null; free: boolean } {
  const free = !t.paidUntil || (!!t.trialEndsAt && t.trialEndsAt > t.paidUntil), due = free ? t.trialEndsAt : t.paidUntil;
  // The practice kitchen is Takeaway Pro's own. A kitchen without any date was never put on a plan here.
  if (!due || t.state === 'PENDING' || t.slug === 'test-kitchen') return { stage: 'none', due: null, stop: null, free };
  const day = local(due).date, stop = instant(day, (GRACE_DAYS + 1) * 1440 + 240);
  const stage = now >= stop ? 'stopped' : local(now).date > day ? 'late' : local(now).date === day ? 'today' : now >= instant(day, -REMIND_DAYS * 1440) ? 'soon' : 'ok';
  return { stage, due, stop, free };
}

/** Not paid for, so no new orders. A kitchen the team switched off is a different thing: see its state. */
export const isStopped = (t: Kitchen, now = new Date()) => t.state === 'ACTIVE' && standing(t, now).stage === 'stopped';
