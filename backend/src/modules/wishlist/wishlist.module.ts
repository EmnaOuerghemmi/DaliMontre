import { Controller, Delete, Get, HttpCode, Injectable, Module, Param, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { notFound } from '../../common/errors';
import { UuidPipe } from '../../common/pipes/uuid.pipe';
import type { AuthUser } from '../../common/types/auth-user';
import { PrismaService } from '../../prisma/prisma.service';
import { visibleProduct } from '../products/catalog.service';
import { cardInclude, presentCard } from '../products/product.presenter';

@Injectable()
export class WishlistService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string) {
    const items = await this.prisma.wishlistItem.findMany({
      where: { wishlist: { userId }, product: visibleProduct },
      orderBy: { createdAt: 'desc' },
      include: { product: { include: cardInclude } },
    });
    return items.map((i) => presentCard(i.product));
  }

  async add(userId: string, productId: string) {
    if (!(await this.prisma.product.findFirst({ where: { id: productId, ...visibleProduct } }))) throw notFound('Produit');
    const { id: wishlistId } = await this.prisma.wishlist.upsert({ where: { userId }, create: { userId }, update: {} });
    await this.prisma.wishlistItem.createMany({ data: [{ wishlistId, productId }], skipDuplicates: true });
  }

  async remove(userId: string, productId: string) {
    await this.prisma.wishlistItem.deleteMany({ where: { productId, wishlist: { userId } } });
  }
}

@ApiTags('Favoris')
@Controller('wishlist')
class WishlistController {
  constructor(private readonly wishlist: WishlistService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.wishlist.list(user.id);
  }

  @Put(':productId')
  @HttpCode(204)
  async add(@CurrentUser() user: AuthUser, @Param('productId', UuidPipe) productId: string) {
    await this.wishlist.add(user.id, productId);
  }

  @Delete(':productId')
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param('productId', UuidPipe) productId: string) {
    await this.wishlist.remove(user.id, productId);
  }
}

@Module({ controllers: [WishlistController], providers: [WishlistService] })
export class WishlistModule {}
