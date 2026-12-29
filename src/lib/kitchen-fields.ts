import { z } from 'zod';
import { kinds, plans } from './plans';

/** What LiboTech asks about every new kitchen, on the join form and in control. */
export const kitchenFields = {
  name: z.string().min(2, 'Enter the name of the kitchen.').max(60), kind: z.enum(kinds as [string, ...string[]], 'Choose what kind of kitchen it is.'), plan: z.enum(plans.map((x) => x.id) as [string, ...string[]], 'Choose how many kitchens there are.'),
  address: z.string().min(3, 'Enter the area or street address.').max(160), owner: z.string().min(2, "Enter the owner's name.").max(60),
  phone: z.string().transform((s) => s.replace(/[\s()-]/g, '')).pipe(z.string().regex(/^(\+27|0)\d{9}$/, 'Enter a phone number like 082 123 4567.')),
  email: z.email('Enter an email address like name@example.com.').transform((s) => s.toLowerCase()),
};
