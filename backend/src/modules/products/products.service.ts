import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { badRequest, conflict, notFound } from '../../common/errors';
import { paginated, skipTake } from '../../common/pagination';
import { slugify, uniqueSlug } from '../../common/slug';
import { type Db, PrismaService } from '../../prisma/prisma.service';
import { UploadsService } from '../uploads/uploads.service';
import type { AdminProductQueryDto, ProductDto } from './product.dto';
import { detailInclude, presentAdmin } from './product.presenter';
import { lockProducts, syncProductStock } from './stock';

export const LOW_STOCK = 5;

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploads: UploadsService,
  ) {}

  async list({ page, limit, q, categoryId, brandId, status, stock, sort }: AdminProductQueryDto) {
    const match = q ? { contains: q.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const } : undefined;
    const where: Prisma.ProductWhereInput = {
      categoryId,
      brandId,
      ...(match && { OR: [{ name: match }, { sku: match }, { variants: { some: { sku: match } } }] }),
      ...(status && { isPublished: status === 'published' }),
      ...(stock === 'out' && { stock: 0 }),
      ...(stock === 'low' && { stock: { gt: 0, lte: LOW_STOCK } }),
      ...(stock === 'in' && { stock: { gt: LOW_STOCK } }),
    };
    const orderBy: Prisma.ProductOrderByWithRelationInput = {
      newest: { createdAt: 'desc' as const },
      name: { name: 'asc' as const },
      price_asc: { effectivePrice: 'asc' as const },
      price_desc: { effectivePrice: 'desc' as const },
      stock: { stock: 'asc' as const },
    }[sort];
    const [items, total] = await Promise.all([
      this.prisma.product.findMany({ where, orderBy: [orderBy, { id: 'asc' }], ...skipTake({ page, limit }), include: detailInclude }),
      this.prisma.product.count({ where }),
    ]);
    return paginated(items.map(presentAdmin), total, { page, limit });
  }

  async get(id: string) {
    return presentAdmin(await this.getOrThrow(id));
  }

  async create(dto: ProductDto) {
    await this.assertReferences(dto);
    await this.assertSkusFree(dto);
    const images = await this.resolveImages(dto, []);
    const slug = await this.freeSlug(dto.slug ?? dto.name);
    const id = await this.prisma.$transaction(async (tx) => {
      const product = await tx.product.create({ data: { ...this.fields(dto), slug, images: { create: images } } });
      await this.saveVariants(tx, product.id, dto);
      return product.id;
    });
    return this.get(id);
  }

  async update(id: string, dto: ProductDto) {
    const current = await this.getOrThrow(id);
    await this.assertReferences(dto);
    await this.assertSkusFree(dto, id);
    const images = await this.resolveImages(dto, current.images);
    const slug = dto.slug && slugify(dto.slug) !== current.slug ? await this.freeSlug(dto.slug, id) : current.slug;
    await this.prisma.$transaction(async (tx) => {
      // Même verrou que la création de commande : le stock saisi ne peut pas écraser une vente en cours.
      await lockProducts(tx, [id]);
      await tx.productImage.deleteMany({ where: { productId: id } });
      await tx.product.update({ where: { id }, data: { ...this.fields(dto), slug, images: { create: images } } });
      await this.saveVariants(tx, id, dto);
    });
    const kept = new Set(images.map((i) => i.publicId));
    await this.uploads.release(current.images.map((i) => i.publicId).filter((p) => !kept.has(p)));
    return this.get(id);
  }

  async setPublished(id: string, isPublished: boolean) {
    const product = await this.getOrThrow(id);
    if (isPublished && !product.images.length) {
      throw badRequest('IMAGE_REQUIRED', 'Ajoutez au moins une image avant de publier ce produit.');
    }
    await this.prisma.product.update({ where: { id }, data: { isPublished } });
    return this.get(id);
  }

  async remove(id: string) {
    const product = await this.getOrThrow(id);
    if (await this.prisma.orderItem.count({ where: { productId: id } })) {
      throw conflict('PRODUCT_HAS_ORDERS', 'Ce produit figure dans des commandes. Désactivez-le plutôt que de le supprimer.');
    }
    await this.prisma.product.delete({ where: { id } });
    await this.uploads.release(product.images.map((i) => i.publicId));
  }

  private fields({ images: _i, variants: _v, slug: _s, ...dto }: ProductDto) {
    return { ...dto, effectivePrice: dto.salePrice ?? dto.price };
  }

  private async saveVariants(tx: Db, productId: string, { variants }: ProductDto) {
    const existing = new Set((await tx.productVariant.findMany({ where: { productId }, select: { id: true } })).map((x) => x.id));
    const keptIds = variants.flatMap((x) => (x.id ? [x.id] : []));
    if (keptIds.some((x) => !existing.has(x))) throw badRequest('UNKNOWN_VARIANT', "Une variante n'appartient pas à ce produit.");
    await tx.productVariant.deleteMany({ where: { productId, id: { notIn: keptIds } } });
    for (const [position, { id, ...data }] of variants.entries()) {
      if (id) await tx.productVariant.update({ where: { id }, data: { ...data, position } });
      else await tx.productVariant.create({ data: { ...data, position, productId } });
    }
    if (variants.length) await syncProductStock(tx, productId);
  }

  /** Une image est soit déjà liée au produit (id), soit un nouvel envoi (publicId). */
  private async resolveImages(dto: ProductDto, current: { id: string; url: string; publicId: string | null }[]) {
    const known = new Map(current.map((i) => [i.id, i]));
    return Promise.all(
      dto.images.map(async ({ id, publicId, alt }, position) => {
        const existing = id ? known.get(id) : undefined;
        if (existing) return { url: existing.url, publicId: existing.publicId, alt, position };
        if (!publicId) throw badRequest('UNKNOWN_IMAGE', "Une des images n'existe plus. Envoyez-la à nouveau.");
        const [stored] = await this.uploads.resolve([publicId]);
        return { ...stored!, alt, position };
      }),
    );
  }

  private async assertReferences({ categoryId, brandId }: ProductDto) {
    const [category, brand] = await Promise.all([
      this.prisma.category.findUnique({ where: { id: categoryId } }),
      this.prisma.brand.findUnique({ where: { id: brandId } }),
    ]);
    if (!category) throw notFound('Catégorie');
    if (!brand) throw notFound('Marque');
  }

  private async assertSkusFree(dto: ProductDto, exceptProductId?: string) {
    const skus = [dto.sku, ...dto.variants.map((x) => x.sku)];
    const [product, variant] = await Promise.all([
      this.prisma.product.findFirst({ where: { sku: { in: skus }, NOT: { id: exceptProductId } } }),
      this.prisma.productVariant.findFirst({ where: { sku: { in: skus }, NOT: { productId: exceptProductId } } }),
    ]);
    const taken = product?.sku ?? variant?.sku;
    if (taken) throw conflict('SKU_TAKEN', `La référence ${taken} est déjà utilisée.`);
  }

  private freeSlug(base: string, exceptId?: string) {
    return uniqueSlug(base, async (slug) => !!(await this.prisma.product.findFirst({ where: { slug, NOT: { id: exceptId } } })));
  }

  private async getOrThrow(id: string) {
    const product = await this.prisma.product.findUnique({ where: { id }, include: detailInclude });
    if (!product) throw notFound('Produit');
    return product;
  }
}
