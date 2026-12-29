import type { Tx } from './db';

type Rule = { freeMealEvery: number; freeMealFrom: Date | null };
export type Card = { need: number; done: number; ready: boolean };

/** How far a customer is towards a free meal, worked out from their orders so it can never drift. Null when the reward is off. */
export async function mealCard(tx: Tx, t: Rule, customerId: string): Promise<Card | null> {
  if (t.freeMealEvery < 2 || !t.freeMealFrom) return null;
  const since = { customerId, createdAt: { gte: t.freeMealFrom } }, need = t.freeMealEvery - 1;
  const [paid, used] = await Promise.all([
    tx.order.count({ where: { ...since, status: 'COMPLETED', freeMealCents: 0 } }),
    // An order that was never paid, or was declined, gives the free meal back.
    tx.order.count({ where: { ...since, status: { notIn: ['CANCELLED', 'DECLINED'] }, freeMealCents: { gt: 0 } } }),
  ]);
  const left = Math.max(0, paid - used * need);
  return { need, done: Math.min(left, need), ready: left >= need };
}

const words = ['', '', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
export const nth = (n: number) => words[n] || `${n}th`;
