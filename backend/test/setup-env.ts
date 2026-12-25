import { TEST_ENV, testDatabaseUrl } from './test-database';

// Chaque worker Jest travaille dans son propre schéma : les suites s'exécutent en parallèle sans se gêner.
Object.assign(process.env, TEST_ENV, { DATABASE_URL: testDatabaseUrl(Number(process.env.JEST_WORKER_ID ?? 1)) });
