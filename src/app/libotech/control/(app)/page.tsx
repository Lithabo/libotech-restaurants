import { line } from '../lines';
import { Overview } from '../overview';
import { addressOf, allKitchens, requireAdmin } from '@/lib/platform';

export default async function Control() {
  const { session } = await requireAdmin();
  return <Overview kitchens={await Promise.all((await allKitchens(session)).map(async (k) => line(k, await addressOf(k.host))))} />;
}
