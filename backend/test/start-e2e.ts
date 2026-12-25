import { execSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { createAdapter } from '../src/prisma/prisma.service';
import { TEST_ENV } from './test-database';

/** API des tests Playwright : base dédiée remise à zéro, compte administrateur de test, port 4100. */
const url = process.env.E2E_DATABASE_URL ?? 'postgresql://montres:montres_dev@localhost:5434/montres_e2e';
if (!new URL(url).pathname.endsWith('_e2e')) throw new Error('La base des tests de bout en bout doit se terminer par « _e2e » : son contenu est effacé.');

Object.assign(process.env, TEST_ENV, {
  DATABASE_URL: url,
  PORT: '4100',
  FRONTEND_URL: 'http://localhost:3100',
  ADMIN_EMAIL: 'admin-e2e@boutique.test',
  ADMIN_PASSWORD: 'Reserve-aux-tests-2026',
});

async function main() {
  const run = (command: string) => execSync(command, { stdio: 'inherit', env: process.env });
  run('npx prisma migrate deploy');
  const prisma = new PrismaClient({ adapter: createAdapter(url) });
  const tables = await prisma.$queryRaw<{ name: string }[]>`SELECT tablename AS name FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.name}"`).join(', ')} CASCADE`);
  await prisma.$disconnect();
  run('npm run db:seed');
  run('npm run db:seed:demo');
  await import(`${process.cwd()}/dist/main.js`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
