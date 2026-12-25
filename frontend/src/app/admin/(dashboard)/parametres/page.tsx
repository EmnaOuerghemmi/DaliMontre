import type { Metadata } from 'next';
import { AdminSettingsPage } from '@/features/admin/settings';

export const metadata: Metadata = { title: 'Paramètres' };

export default function Page() {
  return <AdminSettingsPage />;
}
