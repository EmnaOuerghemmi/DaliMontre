'use client';

import { useEffect } from 'react';
import { useAuth } from '@/stores/auth';
import { useNotifications } from '@/stores/notifications';

/** Ouvre la session au chargement et maintient le flux de notifications. */
export function AppProviders({ children }: { children: React.ReactNode }) {
  const init = useAuth((s) => s.init);
  const userId = useAuth((s) => s.user?.id);
  const load = useNotifications((s) => s.load);

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    if (!userId) return;
    let source: EventSource | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const connect = () => {
      source = new EventSource('/api/v1/notifications/stream');
      source.addEventListener('notification', () => void load());
      source.onerror = () => {
        // Jeton expiré ou serveur redémarré : la relecture renouvelle la session, puis on se reconnecte.
        source?.close();
        retry = setTimeout(() => void load().then(connect), 5000);
      };
    };
    connect();
    return () => {
      clearTimeout(retry);
      source?.close();
    };
  }, [userId, load]);

  return children;
}
