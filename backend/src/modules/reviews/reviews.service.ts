import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { conflict, forbidden, notFound } from '../../common/errors';
import { paginated, skipTake } from '../../common/pagination';
import { publicName } from '../../common/public-name';
import { type Db, PrismaService } from '../../prisma/prisma.service';
import { lockProducts } from '../products/stock';
import type { AdminReviewsQueryDto, ReviewDto, ReviewsQueryDto } from './reviews.dto';

const ORDER_BY = {
  newest: [{ createdAt: 'desc' }],
  best: [{ rating: 'desc' }, { createdAt: 'desc' }],
  worst: [{ rating: 'asc' }, { createdAt: 'desc' }],
} satisfies Record<string, Prisma.ReviewOrderByWithRelationInput[]>;

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(slug: string, { sort, ...page }: ReviewsQueryDto) {
    const where = { product: { slug, isPublished: true }, isHidden: false } satisfies Prisma.ReviewWhereInput;
    const [reviews, total, groups] = await Promise.all([
      this.prisma.review.findMany({ where, orderBy: ORDER_BY[sort], ...skipTake(page), include: { user: true } }),
      this.prisma.review.count({ where }),
      this.prisma.review.groupBy({ by: ['rating'], where, _count: true }),
    ]);
    return {
      ...paginated(
        reviews.map((r) => ({ id: r.id, rating: r.rating, comment: r.comment, author: publicName(r.user), createdAt: r.createdAt, updatedAt: r.updatedAt })),
        total,
        page,
      ),
      distribution: [5, 4, 3, 2, 1].map((rating) => ({ rating, count: groups.find((g) => g.rating === rating)?._count ?? 0 })),
    };
  }

  /** Derniers bons avis réels, pour la page d'accueil. */
  async highlights() {
    const reviews = await this.prisma.review.findMany({
      where: { isHidden: false, rating: { gte: 4 }, product: { isPublished: true } },
      orderBy: { createdAt: 'desc' },
      take: 6,
      include: { user: true, product: { select: { name: true, slug: true } } },
    });
    return reviews.map((r) => ({ id: r.id, rating: r.rating, comment: r.comment, author: publicName(r.user), createdAt: r.createdAt, product: r.product }));
  }

  async mine(userId: string, slug: string) {
    const product = await this.productBySlug(slug);
    const [review, hasPurchased] = await Promise.all([
      this.prisma.review.findUnique({ where: { userId_productId: { userId, productId: product.id } } }),
      this.hasReceived(userId, product.id),
    ]);
    return {
      review: review && { id: review.id, rating: review.rating, comment: review.comment, isHidden: review.isHidden },
      canReview: !review && hasPurchased,
    };
  }

  async create(userId: string, slug: string, dto: ReviewDto) {
    const product = await this.productBySlug(slug);
    if (!(await this.hasReceived(userId, product.id))) {
      throw forbidden('Vous pourrez donner votre avis une fois cet article livré.');
    }
    if (await this.prisma.review.findUnique({ where: { userId_productId: { userId, productId: product.id } } })) {
      throw conflict('ALREADY_REVIEWED', 'Vous avez déjà donné votre avis sur cet article. Vous pouvez le modifier.');
    }
    await this.withRating(product.id, (tx) => tx.review.create({ data: { ...dto, userId, productId: product.id } }));
    return this.mine(userId, slug);
  }

  async update(userId: string, id: string, dto: ReviewDto) {
    const review = await this.ownReview(userId, id);
    await this.withRating(review.productId, (tx) => tx.review.update({ where: { id }, data: dto }));
  }

  async remove(userId: string, id: string) {
    const review = await this.ownReview(userId, id);
    await this.withRating(review.productId, (tx) => tx.review.delete({ where: { id } }));
  }

  async listForAdmin({ page, limit, q, rating, hidden, productId }: AdminReviewsQueryDto) {
    const match = q ? { contains: q.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const } : undefined;
    const where: Prisma.ReviewWhereInput = {
      rating,
      productId,
      isHidden: hidden,
      ...(match && { OR: [{ product: { name: match } }, { comment: match }, { user: { email: match } }] }),
    };
    const [reviews, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...skipTake({ page, limit }),
        include: { user: { select: { id: true, firstName: true, lastName: true, email: true } }, product: { select: { id: true, name: true, slug: true } } },
      }),
      this.prisma.review.count({ where }),
    ]);
    return paginated(
      reviews.map(({ userId: _u, productId: _p, ...r }) => r),
      total,
      { page, limit },
    );
  }

  async setHidden(id: string, isHidden: boolean) {
    const review = await this.getOrThrow(id);
    await this.withRating(review.productId, (tx) => tx.review.update({ where: { id }, data: { isHidden } }));
  }

  async removeAsAdmin(id: string) {
    const review = await this.getOrThrow(id);
    await this.withRating(review.productId, (tx) => tx.review.delete({ where: { id } }));
  }

  /** Applique une modification puis recalcule la moyenne, sous verrou, dans la même transaction. */
  private async withRating(productId: string, change: (tx: Db) => Promise<unknown>) {
    await this.prisma.$transaction(async (tx) => {
      await lockProducts(tx, [productId]);
      await change(tx);
      const { _avg, _count } = await tx.review.aggregate({ where: { productId, isHidden: false }, _avg: { rating: true }, _count: true });
      await tx.product.update({ where: { id: productId }, data: { ratingAverage: _avg.rating ?? 0, ratingCount: _count } });
    });
  }

  private async hasReceived(userId: string, productId: string) {
    return !!(await this.prisma.orderItem.findFirst({ where: { productId, order: { userId, status: 'DELIVERED' } }, select: { id: true } }));
  }

  private async productBySlug(slug: string) {
    const product = await this.prisma.product.findUnique({ where: { slug }, select: { id: true } });
    if (!product) throw notFound('Produit');
    return product;
  }

  private async getOrThrow(id: string) {
    const review = await this.prisma.review.findUnique({ where: { id } });
    if (!review) throw notFound('Avis');
    return review;
  }

  private async ownReview(userId: string, id: string) {
    const review = await this.getOrThrow(id);
    if (review.userId !== userId) throw forbidden('Vous ne pouvez modifier que vos propres avis.');
    return review;
  }
}
