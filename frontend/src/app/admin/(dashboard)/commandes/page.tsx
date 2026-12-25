import type { Metadata } from 'next';
import { AdminOrders } from '@/features/admin/orders';

export const metadata: Metadata = { title: 'Commandes' };

export default function Page() {
  return <AdminOrders />;
}
