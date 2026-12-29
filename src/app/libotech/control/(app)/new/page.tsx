import { NewKitchen } from '../../new-form';
import { kitchenBase, requireAdmin } from '@/lib/platform';

export default async function New() { await requireAdmin(); return <NewKitchen base={kitchenBase()} />; }
