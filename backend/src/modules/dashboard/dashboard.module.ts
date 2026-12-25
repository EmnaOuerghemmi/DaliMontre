import { Controller, Get, Injectable, Module, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { type OrderStatus, Prisma } from '@prisma/client';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { Roles } from '../../common/decorators/auth.decorators';
import { formatMoney } from '../../common/money';
import { PrismaService } from '../../prisma/prisma.service';
import { REVENUE_STATUSES } from '../orders/order-status';
import { LOW_STOCK } from '../products/products.service';

const PERIODS = ['7d', '30d', '12m'] as const;
type Period = (typeof PERIODS)[number];
class SalesQueryDto extends createZodDto(z.object({ period: z.enum(PERIODS).default('30d') })) {}

const TZ = 'Africa/Tunis';
const revenueStatuses = Prisma.join(REVENUE_STATUSES.map((s) => Prisma.sql`${s}::"OrderStatus"`));

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async overview() {
    const [byStatus, customers, products, outOfStock, lowStock, pendingReports, latest, top] = await Promise.all([
      this.prisma.order.groupBy({ by: ['status'], _count: true, _sum: { total: true } }),
      this.prisma.user.count({ where: { role: { name: 'CUSTOMER' } } }),
      this.prisma.product.count(),
      this.prisma.product.count({ where: { stock: 0, isPublished: true } }),
      this.prisma.product.count({ where: { stock: { gt: 0, lte: LOW_STOCK }, isPublished: true } }),
      this.prisma.communityReport.count({ where: { status: 'PENDING' } }),
      this.prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: { id: true, number: true, firstName: true, lastName: true, governorate: true, total: true, status: true, createdAt: true },
      }),
      this.topProducts(),
    ]);
    const statusCounts = Object.fromEntries(byStatus.map((s) => [s.status, s._count])) as Partial<Record<OrderStatus, number>>;
    const revenue = byStatus
      .filter((s) => (REVENUE_STATUSES as readonly OrderStatus[]).includes(s.status))
      .reduce((sum, s) => sum.add(s._sum.total ?? 0), new Prisma.Decimal(0));
    const delivered = byStatus.find((s) => s.status === 'DELIVERED')?._sum.total ?? new Prisma.Decimal(0);
    return {
      orders: { total: byStatus.reduce((n, s) => n + s._count, 0), byStatus: statusCounts },
      revenue: { confirmed: formatMoney(revenue), delivered: formatMoney(delivered) },
      customers,
      products: { total: products, outOfStock, lowStock },
      pendingReports,
      latestOrders: latest.map((o) => ({ ...o, total: formatMoney(o.total) })),
      topProducts: top,
    };
  }

  /** Une entrée par jour ou par mois, y compris les périodes sans vente. */
  async sales(period: Period) {
    const monthly = period === '12m';
    const unit = Prisma.raw(monthly ? `'month'` : `'day'`);
    const step = Prisma.raw(monthly ? `interval '1 month'` : `interval '1 day'`);
    const back = Prisma.raw(monthly ? `interval '11 months'` : period === '7d' ? `interval '6 days'` : `interval '29 days'`);
    const rows = await this.prisma.$queryRaw<{ date: string; orders: number; revenue: Prisma.Decimal }[]>`
      WITH buckets AS (
        SELECT generate_series(date_trunc(${unit}, now() AT TIME ZONE ${TZ}) - ${back}, date_trunc(${unit}, now() AT TIME ZONE ${TZ}), ${step}) AS bucket
      )
      SELECT to_char(b.bucket, 'YYYY-MM-DD') AS date,
             count(o.id) FILTER (WHERE o.status <> 'CANCELLED')::int AS orders,
             coalesce(sum(o.total) FILTER (WHERE o.status IN (${revenueStatuses})), 0) AS revenue
      FROM buckets b
      LEFT JOIN "Order" o ON date_trunc(${unit}, o."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${TZ}) = b.bucket
      GROUP BY b.bucket ORDER BY b.bucket`;
    return rows.map((r) => ({ ...r, revenue: formatMoney(new Prisma.Decimal(r.revenue)) }));
  }

  private async topProducts() {
    const rows = await this.prisma.$queryRaw<{ id: string; name: string; image: string | null; quantity: number; revenue: Prisma.Decimal }[]>`
      SELECT p.id, p.name, sum(i.quantity)::int AS quantity, sum(i."lineTotal") AS revenue,
             (SELECT url FROM "ProductImage" im WHERE im."productId" = p.id ORDER BY position LIMIT 1) AS image
      FROM "OrderItem" i
      JOIN "Order" o ON o.id = i."orderId" AND o.status IN (${revenueStatuses})
      JOIN "Product" p ON p.id = i."productId"
      GROUP BY p.id ORDER BY quantity DESC, revenue DESC LIMIT 5`;
    return rows.map((r) => ({ ...r, revenue: formatMoney(new Prisma.Decimal(r.revenue)) }));
  }
}

@ApiTags('Admin : tableau de bord')
@Roles('ADMIN')
@Controller('admin/dashboard')
class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  overview() {
    return this.dashboard.overview();
  }

  @Get('sales')
  sales(@Query() { period }: SalesQueryDto) {
    return this.dashboard.sales(period);
  }
}

@Module({ controllers: [DashboardController], providers: [DashboardService] })
export class DashboardModule {}
