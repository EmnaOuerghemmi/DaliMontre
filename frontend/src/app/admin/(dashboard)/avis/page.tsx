import type { Metadata } from 'next';
import { AdminReviews } from '@/features/admin/reviews';

export const metadata: Metadata = { title: 'Avis' };

export default function Page() {
  return <AdminReviews />;
}
