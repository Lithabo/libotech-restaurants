import { CheckoutForm } from './form';
import { currentCustomer } from '@/lib/auth';
import { checkoutFacts } from '@/lib/checkout';
import { getTenant } from '@/lib/tenant';

export const metadata = { title: 'Checkout' };

export default async function Checkout() {
  const [t, customer] = await Promise.all([getTenant(), currentCustomer()]);
  return <CheckoutForm {...(await checkoutFacts(t, customer))} />;
}
