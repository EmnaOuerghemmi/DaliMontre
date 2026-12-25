export const WORKERS = 4;
const base = process.env.TEST_DATABASE_URL ?? 'postgresql://montres:montres_dev@localhost:5434/montres_test';

export const testDatabaseUrl = (worker: number) => `${base}?schema=w${((worker - 1) % WORKERS) + 1}`;

export const TEST_ENV = {
  NODE_ENV: 'test',
  JWT_ACCESS_SECRET: 'secret-reserve-aux-tests-automatises-0123456789',
  FRONTEND_URL: 'http://localhost:3000',
  THROTTLE_DISABLED: 'true',
  CLOUDINARY_CLOUD_NAME: '',
  RESEND_API_KEY: '',
  EMAIL_FROM: '',
};
