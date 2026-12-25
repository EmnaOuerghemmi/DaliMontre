'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

/** Filtres d'une liste conservés dans l'adresse : ils survivent au rechargement et au retour arrière. */
export function useQueryState() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const set = (change: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    // Changer un filtre ramène à la première page.
    if (!('page' in change)) next.delete('page');
    for (const [key, value] of Object.entries(change)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };
  /** Paramètres retenus pour l'API, dans l'ordre demandé. */
  const toApi = (keys: string[], extra: Record<string, string> = {}) => {
    const out = new URLSearchParams(extra);
    for (const key of keys) {
      const value = params.get(key);
      if (value) out.set(key, value);
    }
    return out.toString();
  };
  return { get: (key: string) => params.get(key) ?? '', set, toApi };
}
