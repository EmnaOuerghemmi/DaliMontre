import { Prisma } from '@prisma/client';
import { formatMoney, formatMoneyOrNull } from '../../common/money';

export const cardInclude = {
  images: { orderBy: { position: 'asc' }, take: 2, select: { url: true, alt: true } },
  brand: { select: { name: true, slug: true } },
  category: { select: { name: true, slug: true } },
  _count: { select: { variants: { where: { isActive: true } } } },
} satisfies Prisma.ProductInclude;

export const detailInclude = {
  images: { orderBy: { position: 'asc' } },
  variants: { orderBy: { position: 'asc' } },
  brand: true,
  category: true,
} satisfies Prisma.ProductInclude;

type Card = Prisma.ProductGetPayload<{ include: typeof cardInclude }>;
type Detail = Prisma.ProductGetPayload<{ include: typeof detailInclude }>;

export const presentCard = (p: Card) => ({
  id: p.id,
  name: p.name,
  slug: p.slug,
  gender: p.gender,
  price: formatMoney(p.price),
  salePrice: formatMoneyOrNull(p.salePrice),
  effectivePrice: formatMoney(p.effectivePrice),
  inStock: p.stock > 0,
  hasVariants: p._count.variants > 0,
  hasSales: p.soldCount > 0,
  ratingAverage: p.ratingAverage.toNumber(),
  ratingCount: p.ratingCount,
  images: p.images,
  brand: p.brand,
  category: p.category,
});

const presentBase = (p: Detail) => ({
  id: p.id,
  name: p.name,
  slug: p.slug,
  description: p.description,
  sku: p.sku,
  gender: p.gender,
  price: formatMoney(p.price),
  salePrice: formatMoneyOrNull(p.salePrice),
  effectivePrice: formatMoney(p.effectivePrice),
  stock: p.stock,
  specs: p.specs as { label: string; value: string }[],
  ratingAverage: p.ratingAverage.toNumber(),
  ratingCount: p.ratingCount,
});

export const presentDetail = (p: Detail) => ({
  ...presentBase(p),
  images: p.images.map(({ id, url, alt }) => ({ id, url, alt })),
  brand: { name: p.brand.name, slug: p.brand.slug },
  category: { name: p.category.name, slug: p.category.slug },
  variants: p.variants
    .filter((x) => x.isActive)
    .map((x) => ({
      id: x.id,
      name: x.name,
      colorHex: x.colorHex,
      sku: x.sku,
      stock: x.stock,
      price: formatMoney(p.price.add(x.priceDelta)),
      effectivePrice: formatMoney(p.effectivePrice.add(x.priceDelta)),
    })),
});

export const presentAdmin = (p: Detail) => ({
  ...presentBase(p),
  isPublished: p.isPublished,
  soldCount: p.soldCount,
  categoryId: p.categoryId,
  brandId: p.brandId,
  categoryName: p.category.name,
  brandName: p.brand.name,
  images: p.images,
  variants: p.variants.map((x) => ({ ...x, priceDelta: formatMoney(x.priceDelta) })),
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
});
