import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';

/**
 * Lecture faite par le serveur Next.js pour construire une page. Ces requêtes ont toutes la même adresse IP :
 * sans exception, l'ensemble des visiteurs partagerait une seule limite. Les écritures restent limitées.
 */
export function isInternalRead(req: Pick<Request, 'method' | 'headers'>, key: string | undefined): boolean {
  const sent = req.headers['x-internal-key'];
  if (!key || req.method !== 'GET' || typeof sent !== 'string') return false;
  const a = Buffer.from(sent);
  const b = Buffer.from(key);
  return a.length === b.length && timingSafeEqual(a, b);
}
