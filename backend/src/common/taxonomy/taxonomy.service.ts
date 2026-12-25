import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import type { Category } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { UploadsService } from '../../modules/uploads/uploads.service';
import { badRequest, conflict, notFound } from '../errors';
import { slugify, uniqueSlug } from '../slug';
import { v } from '../validation';

export class TaxonomyDto extends createZodDto(
  z.object({
    name: v.text(80),
    slug: v.optionalText(80),
    description: v.optionalText(500),
    imagePublicId: v.optionalText(200),
    position: z.coerce.number().int().min(0).max(9999).default(0),
    isActive: z.boolean().default(true),
  }),
) {}

export class DeleteTaxonomyDto extends createZodDto(
  z.object({ reassignTo: z.uuid().optional() }),
) {}

type Kind = 'category' | 'brand';
const LABEL: Record<Kind, string> = { category: 'Catégorie', brand: 'Marque' };

/** Catégories et marques ont la même structure : une seule implémentation, instanciée deux fois. */
export abstract class TaxonomyService {
  protected constructor(
    protected readonly prisma: PrismaService,
    private readonly uploads: UploadsService,
    private readonly kind: Kind,
  ) {}

  /** Les deux tables ayant les mêmes colonnes, le type de Category convient aux deux. */
  private get table() {
    return this.prisma[this.kind] as unknown as PrismaService['category'];
  }

  private get foreignKey() {
    return this.kind === 'category' ? ('categoryId' as const) : ('brandId' as const);
  }

  /** Éléments actifs qui ont au moins un produit visible, avec leur nombre. */
  async listPublic() {
    const items = await this.table.findMany({
      where: { isActive: true },
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
      include: {
        _count: { select: { products: { where: { isPublished: true, category: { isActive: true }, brand: { isActive: true } } } } },
        // Image de repli quand la catégorie n'en a pas : celle de son produit le plus vendu.
        products: {
          where: { isPublished: true, images: { some: {} } },
          orderBy: { soldCount: 'desc' },
          take: 1,
          select: { images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } } },
        },
      },
    });
    return items.map(({ id, name, slug, description, imageUrl, _count, products }) => ({
      id,
      name,
      slug,
      description,
      imageUrl: imageUrl ?? products[0]?.images[0]?.url ?? null,
      productCount: _count.products,
    }));
  }

  async listAdmin() {
    const items = await this.table.findMany({
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { products: true } } },
    });
    return items.map(({ _count, ...item }) => ({ ...item, productCount: _count.products }));
  }

  async create({ imagePublicId, slug, ...data }: TaxonomyDto) {
    await this.assertNameFree(data.name);
    const image = await this.uploads.resolveOne(imagePublicId, { url: null, publicId: null });
    return this.table.create({
      data: { ...data, slug: await this.freeSlug(slug ?? data.name), imageUrl: image.url, imagePublicId: image.publicId },
    });
  }

  async update(id: string, { imagePublicId, slug, ...data }: TaxonomyDto) {
    const current = await this.getOrThrow(id);
    await this.assertNameFree(data.name, id);
    const image = await this.uploads.resolveOne(imagePublicId, { url: current.imageUrl, publicId: current.imagePublicId });
    const updated = await this.table.update({
      where: { id },
      data: {
        ...data,
        // Sans saisie explicite, l'adresse publique reste stable pour ne pas casser les liens existants.
        slug: slug && slugify(slug) !== current.slug ? await this.freeSlug(slug, id) : current.slug,
        imageUrl: image.url,
        imagePublicId: image.publicId,
      },
    });
    if (current.imagePublicId !== image.publicId) await this.uploads.release([current.imagePublicId]);
    return updated;
  }

  /** Refuse la suppression tant que des produits l'utilisent, sauf si une cible de réaffectation est fournie. */
  async remove(id: string, { reassignTo }: DeleteTaxonomyDto) {
    const current = await this.getOrThrow(id);
    if (reassignTo === id) throw badRequest('INVALID_TARGET', 'Choisissez un autre élément pour la réaffectation.');
    if (reassignTo) await this.getOrThrow(reassignTo);
    await this.prisma.$transaction(async (tx) => {
      const count = await tx.product.count({ where: { [this.foreignKey]: id } });
      if (count > 0) {
        if (!reassignTo) {
          throw conflict('STILL_IN_USE', `${LABEL[this.kind]} utilisée par ${count} produit(s). Réaffectez-les d'abord.`, { productCount: count });
        }
        await tx.product.updateMany({ where: { [this.foreignKey]: id }, data: { [this.foreignKey]: reassignTo } });
      }
      const table = tx[this.kind] as unknown as PrismaService['category'];
      await table.delete({ where: { id } });
    });
    await this.uploads.release([current.imagePublicId]);
  }

  private async getOrThrow(id: string): Promise<Category> {
    const item = await this.table.findUnique({ where: { id } });
    if (!item) throw notFound(LABEL[this.kind]);
    return item;
  }

  private async assertNameFree(name: string, exceptId?: string) {
    const existing = await this.table.findFirst({ where: { name: { equals: name, mode: 'insensitive' }, NOT: { id: exceptId } } });
    if (existing) throw conflict('NAME_TAKEN', `${LABEL[this.kind]} déjà existante : « ${existing.name} ».`);
  }

  private freeSlug(base: string, exceptId?: string) {
    return uniqueSlug(base, async (slug) => !!(await this.table.findFirst({ where: { slug, NOT: { id: exceptId } } })));
  }
}
