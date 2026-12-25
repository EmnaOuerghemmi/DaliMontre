import { Gender } from '@prisma/client';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { paginationSchema } from '../../common/pagination';
import { v } from '../../common/validation';

const csv = z
  .string()
  .max(500)
  .optional()
  .transform((s) => s?.split(',').map((x) => x.trim()).filter(Boolean));

export const PRODUCT_SORTS = ['newest', 'price_asc', 'price_desc', 'popular', 'rating'] as const;

const catalogFilters = z.object({
  q: z.string().trim().max(100).optional(),
  category: csv,
  brand: csv,
  gender: z.enum(Gender).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  minRating: z.coerce.number().min(1).max(5).optional(),
  inStock: z.stringbool().optional(),
  onSale: z.stringbool().optional(),
});
export type CatalogFilters = z.infer<typeof catalogFilters>;

export class CatalogQueryDto extends createZodDto(
  catalogFilters.extend(paginationSchema.shape).extend({
    limit: z.coerce.number().int().min(1).max(48).default(12),
    sort: z.enum(PRODUCT_SORTS).default('newest'),
  }),
) {}

export class AdminProductQueryDto extends createZodDto(
  paginationSchema.extend({
    q: z.string().trim().max(100).optional(),
    categoryId: z.uuid().optional(),
    brandId: z.uuid().optional(),
    status: z.enum(['published', 'draft']).optional(),
    stock: z.enum(['out', 'low', 'in']).optional(),
    sort: z.enum(['newest', 'name', 'price_asc', 'price_desc', 'stock']).default('newest'),
  }),
) {}

const sku = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9._-]{1,39}$/, 'Lettres, chiffres, tirets et points, 2 à 40 caractères.');
const stock = z.coerce.number({ error: 'Nombre invalide.' }).int('Nombre entier attendu.').min(0, 'Le stock ne peut pas être négatif.').max(1_000_000);

export class ProductDto extends createZodDto(
  z
    .object({
      name: v.text(150),
      slug: v.optionalText(80),
      description: v.text(5000),
      sku,
      gender: z.enum(Gender),
      price: v.money.refine((x) => x > 0, 'Le prix doit être supérieur à zéro.'),
      salePrice: z.union([z.literal('').transform(() => null), z.null(), v.money]).default(null),
      stock,
      categoryId: z.uuid('Choisissez une catégorie.'),
      brandId: z.uuid('Choisissez une marque.'),
      isPublished: z.boolean(),
      specs: z.array(z.object({ label: v.text(60), value: v.text(120) })).max(20),
      images: z
        .array(z.object({ id: z.uuid().optional(), publicId: z.string().max(200).optional(), alt: v.optionalText(150) }))
        .max(10, '10 images au maximum.'),
      variants: z
        .array(
          z.object({
            id: z.uuid().optional(),
            name: v.text(80),
            colorHex: z.union([z.literal('').transform(() => null), z.null(), z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Couleur au format #RRGGBB.')]),
            sku,
            priceDelta: v.money,
            stock,
            isActive: z.boolean(),
          }),
        )
        .max(30),
    })
    .superRefine((p, ctx) => {
      if (p.salePrice !== null && (p.salePrice <= 0 || p.salePrice >= p.price)) {
        ctx.addIssue({ code: 'custom', path: ['salePrice'], message: 'Le prix promotionnel doit être inférieur au prix.' });
      }
      const skus = [p.sku, ...p.variants.map((x) => x.sku)];
      skus.forEach((s, i) => {
        if (skus.indexOf(s) !== i) ctx.addIssue({ code: 'custom', path: ['variants', i - 1, 'sku'], message: 'Référence déjà utilisée.' });
      });
      if (p.isPublished && p.images.length === 0) {
        ctx.addIssue({ code: 'custom', path: ['images'], message: 'Ajoutez au moins une image avant de publier.' });
      }
    }),
) {}

export class PublishDto extends createZodDto(z.object({ isPublished: z.boolean() })) {}
