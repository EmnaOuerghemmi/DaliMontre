import type { Metadata } from 'next';
import { Logo } from '@/components/shared/logo';
import { AdminLogin } from '@/features/admin/admin-login';
import { getSettings } from '@/lib/api/server';

export const metadata: Metadata = { title: 'Connexion au back-office', robots: { index: false, follow: false } };

export default async function Page() {
  const settings = await getSettings();
  return (
    <main className="grid min-h-dvh place-items-center bg-ink p-4">
      <div className="w-full max-w-md rounded-lg bg-white p-6 sm:p-9">
        <Logo settings={settings} className="text-navy" />
        <h1 className="mt-6 mb-7 text-3xl">Back-office</h1>
        <AdminLogin />
      </div>
    </main>
  );
}
