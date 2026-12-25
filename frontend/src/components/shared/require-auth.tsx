'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { DialTicks } from '@/components/shared/dial';
import { sessionUser, useAuth } from '@/stores/auth';
import type { Role } from '@/types/api';

/** Confort de navigation uniquement : chaque route de l'API vérifie elle-même la session et le rôle. */
export function RequireAuth({ role, children }: { role?: Role; children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = !!user && (!role || user.role === role);

  useEffect(() => {
    if (!ready || allowed) return;
    if (role === 'ADMIN') router.replace('/admin/connexion');
    else router.replace(`/connexion?suite=${encodeURIComponent(pathname)}`);
  }, [ready, allowed, role, router, pathname]);

  if (!allowed) {
    return (
      <div className="grid min-h-[60vh] place-items-center" role="status" aria-label="Chargement">
        <DialTicks className="size-16 animate-spin text-navy [animation-duration:4s]" length={9} count={24} major={6} />
      </div>
    );
  }
  return children;
}

/** Renvoie true si l'action réservée aux clients connectés peut continuer, sinon propose la connexion. */
export function useLoginGate() {
  const router = useRouter();
  const pathname = usePathname();
  return async (message: string) => {
    if (await sessionUser()) return true;
    toast(message, { action: { label: 'Me connecter', onClick: () => router.push(`/connexion?suite=${encodeURIComponent(pathname)}`) } });
    return false;
  };
}

/** N'accepte qu'un chemin interne : « //site.example » ou « /\site » mèneraient ailleurs. */
export const safeNext = (value: string | null, fallback = '/compte') => (value && /^\/(?![/\\])/.test(value) ? value : fallback);
