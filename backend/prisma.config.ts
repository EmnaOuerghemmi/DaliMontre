import { defineConfig } from 'prisma/config';
import { directDatabaseUrl, loadEnvFiles } from './src/config/env-files';

loadEnvFiles();

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'ts-node --transpile-only prisma/seed.ts' },
  // Pas de env() ici : `prisma generate` doit fonctionner sans base configurée.
  datasource: { url: directDatabaseUrl() },
});
