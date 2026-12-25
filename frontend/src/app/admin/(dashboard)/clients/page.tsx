import type { Metadata } from 'next';
import { AdminCustomers } from '@/features/admin/customers';

export const metadata: Metadata = { title: 'Clients' };

export default function Page() {
  return <AdminCustomers />;
}
