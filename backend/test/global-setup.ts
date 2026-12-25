import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { testDatabaseUrl, WORKERS } from './test-database';

const run = promisify(exec);

/** Applique les vraies migrations à chaque schéma de test : elles sont donc testées elles aussi. */
export default async function globalSetup() {
  // L'une après l'autre : Prisma prend un verrou commun à toute la base pendant une migration.
  for (let worker = 1; worker <= WORKERS; worker++) {
    await run('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: testDatabaseUrl(worker) } });
  }
}
