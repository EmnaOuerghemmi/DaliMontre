import type { Metadata } from 'next';
import { AdminProducts } from '@/features/admin/products';

export const metadata: Metadata = { title: 'Produits' };

export default function Page() {
  return <AdminProducts />;
}
