import type { Metadata } from 'next';
import { EditProduct } from '@/features/admin/product-form';

export const metadata: Metadata = { title: 'Produit' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <EditProduct id={(await params).id} />;
}
