import type { Metadata } from 'next';
import { AdminOrderDetail } from '@/features/admin/order-detail';

export const metadata: Metadata = { title: 'Commande' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <AdminOrderDetail id={(await params).id} />;
}
