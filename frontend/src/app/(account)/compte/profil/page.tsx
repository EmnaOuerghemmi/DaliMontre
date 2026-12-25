'use client';

import { AccountTitle } from '@/features/account/account-title';
import { PasswordForm, ProfileForm } from '@/features/account/profile';
import { useAuth } from '@/stores/auth';

export default function ProfilePage() {
  const user = useAuth((s) => s.user);
  if (!user) return null;
  return (
    <>
      <AccountTitle title="Mon profil" />
      <section className="max-w-2xl">
        <h2 className="mb-5 text-2xl">Informations</h2>
        <ProfileForm user={user} />
      </section>
      <section className="mt-14 border-t pt-10">
        <h2 className="mb-5 text-2xl">Mot de passe</h2>
        <PasswordForm />
      </section>
    </>
  );
}
