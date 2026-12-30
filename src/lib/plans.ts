/**
 * What LiboTech sells. Prices are Thabo's to set: put whole rand in monthly, and the site shows it.
 * While a price is null, the site says "Ask us for a price".
 */
export const TRIAL_DAYS = 14;
export const plans: { id: 'one' | 'few' | 'many'; name: string; size: string; for: string; monthly: number | null; per: string; points: string[] }[] = [
  { id: 'one', name: 'Quick Bite', size: 'One kitchen', for: 'A takeaway, restaurant, food truck or home kitchen', monthly: 859, per: 'a month', points: ['Your own ordering website', 'Counter till and kitchen board', 'Stock, cash-ups and sales reports', 'As many staff as you need'] },
  { id: 'few', name: 'Full Plate', size: '2 to 5 kitchens', for: 'Owners with more than one branch or brand', monthly: 789, per: 'a month for each kitchen', points: ['Everything in Quick Bite', 'All your kitchens on one screen', 'Step into any kitchen without signing in again', 'Copy a menu to a new kitchen'] },
  { id: 'many', name: 'Family Feast', size: '6 or more kitchens', for: 'Franchises, caterers and food groups', monthly: null, per: '', points: ['Everything in Full Plate', 'Setup done with your team', 'A plan built around your kitchens'] },
];
export const planName = (id: string) => plans.find((p) => p.id === id)?.name ?? id;
export const kinds = ['Takeaway', 'Restaurant', 'Chicken takeaway', 'Kota or street food', 'Home kitchen', 'Caterer', 'Food truck', 'Something else'];
