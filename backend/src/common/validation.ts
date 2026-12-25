import { z } from 'zod';
import { GOVERNORATES } from './governorates';

const text = (max: number, min = 1) =>
  z
    .string()
    .trim()
    .min(min, min <= 1 ? 'Ce champ est obligatoire.' : `Au moins ${min} caractères.`)
    .max(max, `${max} caractères au maximum.`);

/** Champ facultatif : une chaîne vide devient null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `${max} caractères au maximum.`)
    .nullish()
    .transform((v) => v || null);

const money = z.coerce
  .number({ error: 'Montant invalide.' })
  .min(0, 'Le montant ne peut pas être négatif.')
  .max(9_999_999, 'Montant trop élevé.')
  .refine((v) => Math.abs(v * 1000 - Math.round(v * 1000)) < 1e-6, 'Trois décimales au maximum.');

/** Numéro tunisien à 8 chiffres, enregistré au format +216XXXXXXXX. */
const phone = z
  .string()
  .transform((v) => v.replace(/[\s.\-()]/g, '').replace(/^(\+216|00216)/, ''))
  .refine((v) => /^[2-9]\d{7}$/.test(v), 'Numéro tunisien à 8 chiffres attendu, par exemple 20 123 456.')
  .transform((v) => `+216${v}`);

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(200)
  .pipe(z.email('Adresse email invalide.'));

const password = z
  .string()
  .min(8, 'Au moins 8 caractères.')
  .max(128, '128 caractères au maximum.')
  .regex(/[A-Za-zÀ-ÿ]/, 'Au moins une lettre.')
  .regex(/\d/, 'Au moins un chiffre.');

const optionalUrl = z
  .union([z.literal(''), z.url({ protocol: /^https$/, error: 'Adresse https attendue.' })])
  .nullish()
  .transform((v) => v || null);

export const v = { text, optionalText, money, phone, email, password, optionalUrl };

export const deliveryAddressShape = {
  firstName: text(80),
  lastName: text(80),
  phone,
  governorate: z.enum(GOVERNORATES, { error: 'Choisissez un gouvernorat.' }),
  city: text(100),
  postalCode: z
    .string()
    .trim()
    .regex(/^(\d{4})?$/, 'Code postal à 4 chiffres.')
    .nullish()
    .transform((x) => x || null),
};
