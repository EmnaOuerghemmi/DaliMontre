import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { notFound } from '../../common/errors';
import { formatMoney } from '../../common/money';
import { paginated, skipTake } from '../../common/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import type { CatalogFilters, CatalogQueryDto, PRODUCT_SORTS } from './product.dto';
import { cardInclude, detailInclude, presentCard, presentDetail } from './product.presenter';

/** Un produit n'est visible que si sa catégorie et sa marque sont actives. */
export const visibleProduct = {
  isPublished: true,
  category: { isActive: true },
  brand: { isActive: true },
} satisfies Prisma.ProductWhereInput;

const ORDER_BY: Record<(typeof PRODUCT_SORTS)[number], Prisma.ProductOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }],
  price_asc: [{ effectivePrice: 'asc' }],
  price_desc: [{ effectivePrice: 'desc' }],
  popular: [{ soldCount: 'desc' }, { createdAt: 'desc' }],
  rating: [{ ratingAverage: 'desc' }, { ratingCount: 'desc' }],
};

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async list({ page, limit, sort, ...filters }: CatalogQueryDto) {
    const where = this.where(filters);
    const [products, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        // L'identifiant départage les égalités : sans lui, un produit pourrait apparaître sur deux pages.
        orderBy: [...ORDER_BY[sort], { id: 'asc' }],
        ...skipTake({ page, limit }),
        include: cardInclude,
      }),
      this.prisma.product.count({ where }),
    ]);
    return paginated(products.map(presentCard), total, { page, limit });
  }

  /** Bornes de prix du catalogue visible, pour le filtre. */
  async priceRange() {
    const { _min, _max } = await this.prisma.product.aggregate({
      where: visibleProduct,
      _min: { effectivePrice: true },
      _max: { effectivePrice: true },
    });
    const zero = new Prisma.Decimal(0);
    return { min: formatMoney(_min.effectivePrice ?? zero), max: formatMoney(_max.effectivePrice ?? zero) };
  }

  async getBySlug(slug: string) {
    const product = await this.prisma.product.findFirst({ where: { slug, ...visibleProduct }, include: detailInclude });
    if (!product) throw notFound('Produit');
    return presentDetail(product);
  }

  async similar(slug: string, limit = 4) {
    const product = await this.prisma.product.findFirst({ where: { slug, ...visibleProduct } });
    if (!product) throw notFound('Produit');
    const base = { ...visibleProduct, id: { not: product.id } } satisfies Prisma.ProductWhereInput;
    const args = { orderBy: [{ soldCount: 'desc' }, { id: 'asc' }], include: cardInclude } satisfies Prisma.ProductFindManyArgs;
    const same = await this.prisma.product.findMany({ where: { ...base, categoryId: product.categoryId }, take: limit, ...args });
    const missing = limit - same.length;
    const others = missing
      ? await this.prisma.product.findMany({
          where: { ...base, categoryId: { not: product.categoryId }, gender: { in: [product.gender, 'UNISEX'] } },
          take: missing,
          ...args,
        })
      : [];
    return [...same, ...others].map(presentCard);
  }

  private where(f: CatalogFilters): Prisma.ProductWhereInput {
    const and: Prisma.ProductWhereInput[] = [visibleProduct];
    // Chaque mot doit être trouvé dans le nom, la marque, la catégorie ou la référence.
    for (const word of f.q?.split(/\s+/).filter(Boolean) ?? []) {
      const match = { contains: word.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
      and.push({ OR: [{ name: match }, { sku: match }, { brand: { name: match } }, { category: { name: match } }] });
    }
    if (f.category?.length) and.push({ category: { slug: { in: f.category } } });
    if (f.brand?.length) and.push({ brand: { slug: { in: f.brand } } });
    if (f.gender) and.push({ gender: f.gender === 'UNISEX' ? 'UNISEX' : { in: [f.gender, 'UNISEX'] } });
    if (f.minPrice !== undefined) and.push({ effectivePrice: { gte: f.minPrice } });
    if (f.maxPrice !== undefined) and.push({ effectivePrice: { lte: f.maxPrice } });
    if (f.minRating !== undefined) and.push({ ratingAverage: { gte: f.minRating } });
    if (f.inStock) and.push({ stock: { gt: 0 } });
    if (f.onSale) and.push({ salePrice: { not: null } });
    return { AND: and };
  }
}
