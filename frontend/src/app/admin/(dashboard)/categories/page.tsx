import type { Metadata } from 'next';
import { AdminTaxonomies } from '@/features/admin/taxonomies';

export const metadata: Metadata = { title: 'Catégories' };

export default function Page() {
  return <AdminTaxonomies resource="categories" />;
}
