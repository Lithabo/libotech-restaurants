/**
 * What LiboTech sells. Prices are Thabo's to set: put whole rand in monthly, and the site shows it.
 * While a price is null, the site says "Ask us for a price".
 */
export const TRIAL_DAYS = 14;
/** monthly is one price for the whole plan, however many of its kitchens are used. Keep each plan dearer than the one before. */
export const plans: { id: 'one' | 'few' | 'many'; name: string; size: string; for: string; monthly: number | null; per: string; points: string[] }[] = [
  { id: 'one', name: 'Starter', size: 'One kitchen', for: 'A takeaway, restaurant, food truck or home kitchen', monthly: 299, per: 'a month', points: ['Your own ordering website', 'Counter till and kitchen board', 'Stock, cash-ups and sales reports', 'As many staff as you need'] },
  { id: 'few', name: 'Main Course', size: '2 to 5 kitchens', for: 'Owners with more than one branch or brand', monthly: 599, per: 'a month for up to 5 kitchens', points: ['All your kitchens on one screen', 'Step into any kitchen without signing in again', 'Copy a menu to a new kitchen'] },
  { id: 'many', name: 'Chef\'s Special', size: '6 to 10 kitchens', for: 'Franchises, caterers and food groups', monthly: 999, per: 'a month for up to 10 kitchens', points: ['Setup done with your team', 'A plan built around your kitchens'] },
];
/** What every plan has, shown under the three cards. */
export const everyPlan = ['Ordering website', 'Till and kitchen board', 'Stock warnings', 'Cash-ups and sales reports', 'As many staff as you need'];
/** The words about monthly invoices. They are true from the release that sends the invoices. */
export const MONTHLY_INVOICES = true;
/**
 * The first plan with automatic WhatsApp ordering. Bigger plans have it too. To move it, change only this line:
 * the prices, questions, sign-up page and the software all follow it.
 */
const WHATSAPP_FROM: (typeof plans)[number]['id'] = 'many';
export const whatsappPlan = plans.find((p) => p.id === WHATSAPP_FROM)!;
export const hasWhatsapp = (plan: string) => plans.findIndex((p) => p.id === plan) >= plans.indexOf(whatsappPlan);
export const planName = (id: string) => plans.find((p) => p.id === id)?.name ?? id;
/** What an owner pays a month for the whole plan, or null when the price is agreed with them. */
export const monthlyCents = (id: string) => { const m = plans.find((p) => p.id === id)?.monthly; return m ? m * 100 : null; };
export const kinds = ['Takeaway', 'Restaurant', 'Chicken takeaway', 'Kota or street food', 'Home kitchen', 'Caterer', 'Food truck', 'Something else'];
