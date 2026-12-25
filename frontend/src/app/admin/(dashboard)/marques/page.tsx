import type { Metadata } from 'next';
import { AdminTaxonomies } from '@/features/admin/taxonomies';

export const metadata: Metadata = { title: 'Marques' };

export default function Page() {
  return <AdminTaxonomies resource="brands" />;
}
