import type { Metadata } from 'next';
import { ResetForm } from '@/features/auth/auth-forms';
import { AuthPanel } from '@/features/auth/auth-panel';

export const metadata: Metadata = { title: 'Nouveau mot de passe', robots: { index: false } };

export default function Page() {
  return (
    <AuthPanel title="Nouveau mot de passe" className="lg:pr-[17.5rem]">
      <ResetForm />
    </AuthPanel>
  );
}
