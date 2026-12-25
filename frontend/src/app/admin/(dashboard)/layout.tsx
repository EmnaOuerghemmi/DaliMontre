import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin/admin-shell';
import { RequireAuth } from '@/components/shared/require-auth';
import { getSettings } from '@/lib/api/server';

export const metadata: Metadata = { title: 'Back-office', robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { storeName, logoUrl } = await getSettings();
  return (
    <RequireAuth role="ADMIN">
      <AdminShell settings={{ storeName, logoUrl }}>{children}</AdminShell>
    </RequireAuth>
  );
}
