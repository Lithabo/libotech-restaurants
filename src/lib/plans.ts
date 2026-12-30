/**
 * What LiboTech sells. Prices are Thabo's to set: put whole rand in monthly, and the site shows it.
 * While a price is null, the site says "Ask us for a price".
 */
export const TRIAL_DAYS = 14;
/** from is the smallest number of kitchens on the plan. The price on the card is for that many, so a bigger plan never looks cheaper. */
export const plans: { id: 'one' | 'few' | 'many'; name: string; size: string; for: string; from: number; monthly: number | null; per: string; points: string[] }[] = [
  { id: 'one', name: 'Quick Bite', size: 'One kitchen', for: 'A takeaway, restaurant, food truck or home kitchen', from: 1, monthly: 859, per: 'a month', points: ['Your own ordering website', 'Counter till and kitchen board', 'Stock, cash-ups and sales reports', 'As many staff as you need'] },
  { id: 'few', name: 'Full Plate', size: '2 to 5 kitchens', for: 'Owners with more than one branch or brand', from: 2, monthly: 789, per: 'a month for each kitchen', points: ['All your kitchens on one screen', 'Step into any kitchen without signing in again', 'Copy a menu to a new kitchen'] },
  { id: 'many', name: 'Family Feast', size: '6 or more kitchens', for: 'Franchises, caterers and food groups', from: 6, monthly: null, per: 'a month for each kitchen', points: ['Setup done with your team', 'A plan built around your kitchens'] },
];
/** What every plan has, shown under the three cards. */
export const everyPlan = ['Ordering website', 'Till and kitchen board', 'Stock warnings', 'Cash-ups and sales reports', 'As many staff as you need'];
/** Only the test site shows this, with a clear label, until Thabo sets the real monthly price above. */
export const EXAMPLE_MONTHLY = 789;
/**
 * The first plan with automatic WhatsApp ordering. Bigger plans have it too. To move it, change only this line:
 * the prices, questions, sign-up page and the software all follow it.
 */
const WHATSAPP_FROM: (typeof plans)[number]['id'] = 'many';
export const whatsappPlan = plans.find((p) => p.id === WHATSAPP_FROM)!;
export const hasWhatsapp = (plan: string) => plans.findIndex((p) => p.id === plan) >= plans.indexOf(whatsappPlan);
export const planName = (id: string) => plans.find((p) => p.id === id)?.name ?? id;
export const kinds = ['Takeaway', 'Restaurant', 'Chicken takeaway', 'Kota or street food', 'Home kitchen', 'Caterer', 'Food truck', 'Something else'];
