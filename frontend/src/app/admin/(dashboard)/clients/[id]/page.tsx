import type { Metadata } from 'next';
import { AdminCustomerDetail } from '@/features/admin/customers';

export const metadata: Metadata = { title: 'Client' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <AdminCustomerDetail id={(await params).id} />;
}
