import { z } from 'zod';

/** Mêmes règles que l'API, qui revérifie tout. Ici, elles servent à guider la saisie. */
export const GOVERNORATES = [
  'Ariana', 'Béja', 'Ben Arous', 'Bizerte', 'Gabès', 'Gafsa', 'Jendouba', 'Kairouan',
  'Kasserine', 'Kébili', 'Le Kef', 'Mahdia', 'La Manouba', 'Médenine', 'Monastir', 'Nabeul',
  'Sfax', 'Sidi Bouzid', 'Siliana', 'Sousse', 'Tataouine', 'Tozeur', 'Tunis', 'Zaghouan',
] as const;

export const text = (max: number, min = 1) =>
  z.string().trim().min(min, min <= 1 ? 'Ce champ est obligatoire.' : `Au moins ${min} caractères.`).max(max, `${max} caractères au maximum.`);
export const optionalText = (max: number) => z.string().trim().max(max, `${max} caractères au maximum.`);
const cleanPhone = (v: string) => v.replace(/[\s.\-()]/g, '').replace(/^(\+216|00216)/, '');
export const phone = z.string().refine((v) => /^[2-9]\d{7}$/.test(cleanPhone(v)), 'Numéro à 8 chiffres, par exemple 20 123 456.');
export const optionalPhone = z.string().refine((v) => !v.trim() || /^[2-9]\d{7}$/.test(cleanPhone(v)), 'Numéro à 8 chiffres, par exemple 20 123 456.');
export const email = z.string().trim().pipe(z.email('Adresse email invalide.'));
export const optionalEmail = z.union([z.literal(''), email]);
export const password = z
  .string()
  .min(8, 'Au moins 8 caractères.')
  .max(128, '128 caractères au maximum.')
  .regex(/[A-Za-zÀ-ÿ]/, 'Au moins une lettre.')
  .regex(/\d/, 'Au moins un chiffre.');
/** Montant saisi avec une virgule ou un point. */
export const amount = z
  .string()
  .trim()
  .transform((v) => v.replace(/\s/g, '').replace(',', '.'))
  .refine((v) => /^\d{1,7}(\.\d{1,3})?$/.test(v), 'Montant invalide, par exemple 129,900.');
export const optionalAmount = z.union([z.literal(''), amount]);

export const addressShape = {
  firstName: text(80),
  lastName: text(80),
  phone,
  governorate: z.enum(GOVERNORATES, { error: 'Choisissez un gouvernorat.' }),
  city: text(100),
  postalCode: z.string().trim().regex(/^(\d{4})?$/, 'Code postal à 4 chiffres.'),
};
