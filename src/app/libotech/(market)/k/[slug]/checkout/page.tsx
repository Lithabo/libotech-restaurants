import { CheckoutForm } from '@/app/(store)/checkout/form';
import { marketCheckout, marketVoucher } from '@/app/libotech/market-actions';
import { checkoutFacts } from '@/lib/checkout';
import { marketKitchen } from '@/lib/market';

export const metadata = { title: 'Checkout', robots: { index: false } };

export default async function Checkout({ params }: { params: Promise<{ slug: string }> }) {
  const t = await marketKitchen((await params).slug), facts = await checkoutFacts(t, null);
  return (
    <>
      <p className="mx-auto max-w-6xl px-4 pt-6 text-lg font-semibold sm:px-8">Your order from {t.name}</p>
      <CheckoutForm {...facts} shop={{ ...facts.shop, rewards: false }} act={{ checkout: marketCheckout.bind(null, t.slug), tryVoucher: marketVoucher.bind(null, t.slug) }} menuHref={`/k/${t.slug}`} />
    </>
  );
}
