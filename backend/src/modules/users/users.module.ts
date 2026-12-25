import { Body, Controller, Get, Injectable, Module, Param, Patch, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { Roles } from '../../common/decorators/auth.decorators';
import { notFound } from '../../common/errors';
import { formatMoney } from '../../common/money';
import { paginated, paginationSchema, skipTake } from '../../common/pagination';
import { UuidPipe } from '../../common/pipes/uuid.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import { SessionService } from '../auth/session.service';
import { REVENUE_STATUSES } from '../orders/order-status';

class CustomersQueryDto extends createZodDto(
  paginationSchema.extend({ q: z.string().trim().max(100).optional(), active: z.stringbool().optional() }),
) {}
class ActiveDto extends createZodDto(z.object({ isActive: z.boolean() })) {}

/** Sélection explicite : le mot de passe haché et les jetons ne quittent jamais la base. */
const safeUser = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
  ) {}

  async list({ page, limit, q, active }: CustomersQueryDto) {
    const and = (q?.split(/\s+/).filter(Boolean) ?? []).map((word): Prisma.UserWhereInput => {
      const match = { contains: word.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
      return { OR: [{ firstName: match }, { lastName: match }, { email: match }, { phone: match }] };
    });
    const where: Prisma.UserWhereInput = { role: { name: 'CUSTOMER' }, isActive: active, AND: and };
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({ where, orderBy: { createdAt: 'desc' }, ...skipTake({ page, limit }), select: safeUser }),
      this.prisma.user.count({ where }),
    ]);
    const stats = await this.stats(users.map((u) => u.id));
    return paginated(users.map((u) => ({ ...u, ...stats(u.id) })), total, { page, limit });
  }

  async get(id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, role: { name: 'CUSTOMER' } },
      select: { ...safeUser, addresses: { orderBy: { isDefault: 'desc' } }, _count: { select: { reviews: true, posts: true } } },
    });
    if (!user) throw notFound('Client');
    const stats = await this.stats([id]);
    const cancelled = await this.prisma.order.count({ where: { userId: id, status: 'CANCELLED' } });
    return { ...user, ...stats(id), cancelledCount: cancelled };
  }

  /** Limité aux clients : un administrateur ne peut pas se bloquer, ni bloquer un collègue, par cette route. */
  async setActive(id: string, isActive: boolean) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({ where: { id, role: { name: 'CUSTOMER' } }, data: { isActive } });
      if (!count) throw notFound('Client');
      if (!isActive) await this.sessions.revokeAll(id, tx);
    });
    return this.get(id);
  }

  private async stats(ids: string[]) {
    const [orders, revenue] = await Promise.all([
      this.prisma.order.groupBy({ by: ['userId'], where: { userId: { in: ids } }, _count: true, _max: { createdAt: true } }),
      this.prisma.order.groupBy({ by: ['userId'], where: { userId: { in: ids }, status: { in: [...REVENUE_STATUSES] } }, _sum: { total: true } }),
    ]);
    return (id: string) => {
      const o = orders.find((x) => x.userId === id);
      const total = revenue.find((x) => x.userId === id)?._sum.total;
      return { orderCount: o?._count ?? 0, lastOrderAt: o?._max.createdAt ?? null, totalSpent: total ? formatMoney(total) : '0.000' };
    };
  }
}

@ApiTags('Admin : clients')
@Roles('ADMIN')
@Controller('admin/customers')
class AdminCustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  list(@Query() query: CustomersQueryDto) {
    return this.customers.list(query);
  }

  @Get(':id')
  get(@Param('id', UuidPipe) id: string) {
    return this.customers.get(id);
  }

  @Patch(':id/active')
  setActive(@Param('id', UuidPipe) id: string, @Body() dto: ActiveDto) {
    return this.customers.setActive(id, dto.isActive);
  }
}

@Module({ controllers: [AdminCustomersController], providers: [CustomersService] })
export class UsersModule {}
