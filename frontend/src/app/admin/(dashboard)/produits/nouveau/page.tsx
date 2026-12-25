import type { Metadata } from 'next';
import { NewProduct } from '@/features/admin/product-form';

export const metadata: Metadata = { title: 'Nouveau produit' };

export default function Page() {
  return <NewProduct />;
}
