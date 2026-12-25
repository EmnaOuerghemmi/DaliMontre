import { z } from 'zod';

const optional = z
  .string()
  .optional()
  .transform((v) => v?.trim() || undefined);

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(4000),
    DATABASE_URL: z.string().min(1),
    JWT_ACCESS_SECRET: z.string().min(32, 'au moins 32 caractères'),
    FRONTEND_URL: z.url().transform((v) => v.replace(/\/$/, '')),
    ALLOWED_ORIGINS: optional,
    TRUST_PROXY: z.coerce.number().int().min(0).default(1),
    THROTTLE_DISABLED: z.stringbool().default(false),
    INTERNAL_API_KEY: optional,
    CLOUDINARY_CLOUD_NAME: optional,
    CLOUDINARY_API_KEY: optional,
    CLOUDINARY_API_SECRET: optional,
    CLOUDINARY_FOLDER: z.string().default('montres'),
    RESEND_API_KEY: optional,
    EMAIL_FROM: optional,
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return;
    // Le disque d'un hébergeur est effacé à chaque déploiement : le stockage local y perdrait les images.
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
      ctx.addIssue({ code: 'custom', path: ['CLOUDINARY_CLOUD_NAME'], message: 'Cloudinary est obligatoire en production' });
    }
    if ((env.INTERNAL_API_KEY?.length ?? 0) < 32) {
      ctx.addIssue({ code: 'custom', path: ['INTERNAL_API_KEY'], message: 'obligatoire en production, au moins 32 caractères, identique côté Next.js' });
    }
    if (env.THROTTLE_DISABLED) {
      ctx.addIssue({ code: 'custom', path: ['THROTTLE_DISABLED'], message: 'interdit en production' });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  - ${i.path.join('.')} : ${i.message}`);
    throw new Error(`Configuration invalide (voir .env.example) :\n${lines.join('\n')}`);
  }
  return result.data;
}
