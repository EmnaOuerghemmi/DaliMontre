import { resolve } from 'node:path';
import { config } from 'dotenv';

const backend = resolve(__dirname, '../..');

/**
 * `.env.local`, à la racine, est écrit par `neon env pull` : la base qu'il désigne passe avant celle de `backend/.env`.
 * Les variables déjà présentes dans l'environnement (hébergeur, tests) passent avant les deux.
 */
export const ENV_FILES = [resolve(backend, '../.env.local'), resolve(backend, '.env')];

/** Pour les scripts lancés hors de Nest : migrations et données initiales. */
export const loadEnvFiles = () => config({ path: ENV_FILES, quiet: true });

/**
 * Connexion directe pour les migrations : la connexion groupée de Neon (`-pooler`) ne convient pas à leurs verrous.
 * Elle n'est prise que si elle désigne la même base que DATABASE_URL. Sinon, les tests, qui fixent leur propre
 * DATABASE_URL, appliqueraient leurs migrations à Neon.
 */
export function directDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const { DATABASE_URL: pooled, DATABASE_URL_UNPOOLED: direct } = env;
  if (!pooled || !direct) return pooled ?? '';
  const [a, b] = [new URL(pooled), new URL(direct)];
  return a.hostname.replace('-pooler.', '.') === b.hostname && a.pathname === b.pathname ? direct : pooled;
}
