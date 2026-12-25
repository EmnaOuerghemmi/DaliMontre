'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from '@/lib/api/client';

interface State<T> {
  key: string | null;
  data: T | null;
  error: string | null;
}

/**
 * Lecture d'une ressource. `path` à null suspend l'appel. Pendant un changement de page ou de filtre,
 * les données précédentes restent affichées avec `loading` à true.
 */
export function useApi<T>(path: string | null) {
  const [version, setVersion] = useState(0);
  const key = path === null ? null : `${version}:${path}`;
  const [state, setState] = useState<State<T>>({ key: null, data: null, error: null });
  const latest = useRef(key);

  useEffect(() => {
    latest.current = key;
    if (path === null) return;
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal })
      .then((data) => setState({ key, data, error: null }))
      .catch((error: Error) => {
        if (error.name !== 'AbortError') setState({ key, data: null, error: errorMessage(error) });
      });
    return () => controller.abort();
  }, [key, path]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback((update: (data: T) => T) => setState((s) => (s.data ? { ...s, data: update(s.data) } : s)), []);
  return { data: state.data, error: state.error, loading: key !== null && state.key !== key, reload, setData };
}
