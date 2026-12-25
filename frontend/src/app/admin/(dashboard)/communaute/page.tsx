import type { Metadata } from 'next';
import { AdminCommunity } from '@/features/admin/community';

export const metadata: Metadata = { title: 'Communauté' };

export default function Page() {
  return <AdminCommunity />;
}
