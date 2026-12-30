import { CartProvider } from '@/components/cart';
import { anyKitchen } from '@/lib/market';
import { loadMenu } from '@/lib/menu';

export default async function Kitchen({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const t = await anyKitchen((await params).slug);
  return <CartProvider shop={t.slug} menu={await loadMenu(t.id)} modes={[...(t.deliveryEnabled ? ['DELIVERY' as const] : []), ...(t.collectionEnabled ? ['COLLECTION' as const] : [])]}><div className="pt-24">{children}</div></CartProvider>;
}
