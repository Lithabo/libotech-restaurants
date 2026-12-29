import { line } from '../../lines';
import { KitchenList } from '../../list';
import { addressOf, allKitchens, requireAdmin } from '@/lib/platform';

export default async function Kitchens() {
  const { session } = await requireAdmin();
  return <KitchenList kitchens={await Promise.all((await allKitchens(session)).map(async (k) => line(k, await addressOf(k.host))))} />;
}
