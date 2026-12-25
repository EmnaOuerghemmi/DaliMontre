import 'server-only';
import { cache } from 'react';
import type { StoreSettings } from '@/types/api';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

/**
 * Lecture publique depuis le serveur Next.js. Renvoie null pour une ressource introuvable.
 * Sans cache : une durée de validité servirait encore l'ancien prix au premier visiteur suivant son expiration.
 */
export async function serverGet<T>(path: string): Promise<T | null> {
  const response = await fetch(`${API_URL}/api/v1${path}`, {
    cache: 'no-store',
    headers: process.env.INTERNAL_API_KEY ? { 'x-internal-key': process.env.INTERNAL_API_KEY } : undefined,
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`API ${response.status} sur ${path}`);
  return (await response.json()) as T;
}

const FALLBACK: StoreSettings = {
  storeName: 'DaliStore',
  logoUrl: null,
  email: null,
  phone: null,
  address: null,
  legalName: null,
  taxId: null,
  tradeRegister: null,
  facebookUrl: null,
  instagramUrl: null,
  tiktokUrl: null,
  heroTitle: 'Le temps se porte au poignet',
  heroText: '',
  heroImageUrl: null,
  shippingFee: '0.000',
  freeShippingThreshold: null,
  deliveryInfo: '',
  newsletterEnabled: false,
  newsletterText: '',
};

/** Utilisés par toutes les pages : l'API indisponible pendant un build ne doit pas le faire échouer. */
export const getSettings = cache(async (): Promise<StoreSettings> => {
  try {
    return (await serverGet<StoreSettings>('/settings')) ?? FALLBACK;
  } catch {
    return FALLBACK;
  }
});
