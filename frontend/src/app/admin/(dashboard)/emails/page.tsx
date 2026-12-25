import type { Metadata } from 'next';
import { AdminEmails } from '@/features/admin/emails';

export const metadata: Metadata = { title: 'Emails' };

export default function Page() {
  return <AdminEmails />;
}
