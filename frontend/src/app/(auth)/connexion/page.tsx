import type { Metadata } from 'next';
import { LoginForm } from '@/features/auth/auth-forms';
import { AuthPanel } from '@/features/auth/auth-panel';

export const metadata: Metadata = { title: 'Connexion', robots: { index: false } };

export default function Page() {
  return (
    <AuthPanel tabs title="Connexion" intro="Retrouvez vos commandes, vos favoris et vos adresses." className="lg:pr-[17.5rem]">
      <LoginForm />
    </AuthPanel>
  );
}
