import { defineConfig, devices } from '@playwright/test';

/** Avant de lancer : `npm run build` dans backend, puis `npm run build:e2e` ici. */
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 4,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://localhost:3100', locale: 'fr-FR', timezoneId: 'Africa/Tunis', trace: 'retain-on-failure', screenshot: 'only-on-failure', ...devices['Desktop Chrome'] },
  // Les pages sont contrôlées après les parcours, qui créent et suppriment des produits.
  projects: [
    { name: 'parcours', testIgnore: 'pages.spec.ts' },
    { name: 'pages', testMatch: 'pages.spec.ts', dependencies: ['parcours'] },
  ],
  webServer: [
    { command: 'npm --prefix ../backend run start:e2e', url: 'http://localhost:4100/api/v1/products', timeout: 90_000 },
    { command: 'npx next start -p 3100', url: 'http://localhost:3100/robots.txt', timeout: 60_000, env: { NEXT_DIST_DIR: '.next-e2e', API_URL: 'http://localhost:4100', NEXT_PUBLIC_SITE_URL: 'http://localhost:3100' } },
  ],
});
