import type { Metadata } from 'next';
import { RequireAuth } from '@/components/shared/require-auth';
import { AccountNav } from '@/features/account/account-nav';

export const metadata: Metadata = { title: 'Mon compte', robots: { index: false } };

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <div className="container-page grid gap-8 pt-4 sm:pt-8 lg:grid-cols-[13rem_1fr] lg:gap-16 lg:pt-16">
        <AccountNav />
        <div className="min-w-0">{children}</div>
      </div>
    </RequireAuth>
  );
}
