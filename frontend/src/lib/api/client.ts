'use client';

export interface FieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }

  get fieldErrors(): FieldError[] {
    return this.code === 'VALIDATION_ERROR' && Array.isArray(this.details) ? (this.details as FieldError[]) : [];
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;
interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
}

/** Appelé quand la session ne peut plus être renouvelée. Branché par le store d'authentification. */
let onSessionLost: () => void = () => undefined;
export const setSessionLostHandler = (handler: () => void) => {
  onSessionLost = handler;
};

let refreshing: Promise<boolean> | null = null;
/** Un seul renouvellement à la fois, partagé par toutes les requêtes en attente. */
export function refreshSession(): Promise<boolean> {
  refreshing ??= fetch('/api/v1/auth/refresh', { method: 'POST' })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export function buildUrl(path: string, query?: Query) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  const qs = params.toString();
  return `/api/v1${path}${qs ? `${path.includes('?') ? '&' : '?'}${qs}` : ''}`;
}

export async function api<T>(path: string, { method = 'GET', body, query, signal }: Options = {}): Promise<T> {
  const send = () =>
    fetch(buildUrl(path, query), {
      method,
      signal,
      cache: 'no-store',
      ...(body instanceof FormData
        ? { body }
        : body !== undefined && { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
    });

  let response: Response;
  try {
    response = await send();
    if (response.status === 401 && !path.startsWith('/auth/log')) {
      const { code } = (await response.clone().json().catch(() => ({}))) as { code?: string };
      if (code === 'SESSION_EXPIRED') {
        // Si le renouvellement échoue, les cookies sont effacés : la seconde tentative part en visiteur.
        if (!(await refreshSession())) onSessionLost();
        response = await send();
      }
    }
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new ApiError(0, 'NETWORK', 'Connexion impossible. Vérifiez votre réseau puis réessayez.');
  }

  if (response.status === 204) return undefined as T;
  const data = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!response.ok) {
    throw new ApiError(
      response.status,
      (data?.code as string) ?? 'UNKNOWN',
      (data?.message as string) ?? 'Le service est momentanément indisponible. Réessayez dans un instant.',
      data?.details,
    );
  }
  return data as T;
}

export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Une erreur est survenue. Réessayez dans un instant.';
