import { OrderBoard } from './load';
import { requireStaff } from '@/lib/auth';

export const metadata = { title: 'Orders' };

export default async function Orders() {
  return <OrderBoard {...await requireStaff('OWNER', 'MANAGER')} />;
}
