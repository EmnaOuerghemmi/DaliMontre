'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { LoginFields } from '@/features/auth/auth-forms';
import { useAuth } from '@/stores/auth';

export function AdminLogin() {
  const { user } = useAuth();
  const router = useRouter();
  const isAdmin = user?.role === 'ADMIN';
  useEffect(() => {
    if (isAdmin) router.replace('/admin');
  }, [isAdmin, router]);
  return (
    <>
      {user && !isAdmin && (
        <p role="alert" className="mb-5 bg-mist p-4">
          Le compte {user.email} n’a pas accès au back-office. Connectez-vous avec un compte administrateur ou <Link href="/" className="underline underline-offset-4">retournez à la boutique</Link>.
        </p>
      )}
      <LoginFields />
    </>
  );
}
