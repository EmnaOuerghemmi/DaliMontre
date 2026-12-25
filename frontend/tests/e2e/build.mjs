import { execSync } from 'node:child_process';

// Les réécritures vers l'API sont figées au build : les tests ont donc leur propre version, reliée à l'API de test.
execSync('npx next build', { stdio: 'inherit', env: { ...process.env, NEXT_DIST_DIR: '.next-e2e', API_URL: 'http://localhost:4100', NEXT_PUBLIC_SITE_URL: 'http://localhost:3100' } });
