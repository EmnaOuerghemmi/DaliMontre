import type { Metadata } from 'next';
import { ForgotForm } from '@/features/auth/auth-forms';
import { AuthPanel } from '@/features/auth/auth-panel';

export const metadata: Metadata = { title: 'Mot de passe oublié', robots: { index: false } };

export default function Page() {
  return (
    <AuthPanel title="Mot de passe oublié" className="lg:pr-[17.5rem]">
      <ForgotForm />
    </AuthPanel>
  );
}
