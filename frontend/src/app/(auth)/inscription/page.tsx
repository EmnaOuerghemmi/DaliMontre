import type { Metadata } from 'next';
import { RegisterForm } from '@/features/auth/auth-forms';
import { AuthPanel } from '@/features/auth/auth-panel';

export const metadata: Metadata = { title: 'Créer un compte', robots: { index: false } };

export default function Page() {
  return (
    <AuthPanel tabs title="Créer un compte" intro="Pour suivre vos commandes, garder vos favoris et donner votre avis." className="lg:pr-[22rem]">
      <RegisterForm />
    </AuthPanel>
  );
}
